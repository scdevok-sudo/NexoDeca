/**
 * generate-certificates — "Cierra" una capacitación y genera los PDFs de certificado.
 * Módulo: M7 · Certificados (spec §7)
 *
 * POST JSON { trainingId: uuid }
 * Respuesta: { generados: number }
 * Errores: 400 sin asistentes aprobados · 401 · 403 · 404 no existe (o es de otro capacitador) · 405 ·
 *   409 anulada o ya cerrada.
 *
 * Qué hace:
 *  1. Valida permisos y estado de la capacitación.
 *  2. Genera un PDF por asistente APROBADO (pdf-lib, ver docs/decisiones-tecnicas.md): logo, nombre, DNI y puesto,
 *     tema, fecha, vigencia, nro de registro, capacitador, firma EN USO del Responsable de Seg. e Higiene (si hay una; 0029) y un QR que lleva a /certificado/<id> (verificación pública, certificate-verify).
 *  3. Sube cada PDF al bucket privado 'certificados-pdf' con un nombre único (nunca sobrescribe).
 *  4. Registra los certificados y marca la capacitación como cerrada en UNA transacción (RPC finalize_certificates,
 *     0020/0024). Si eso falla, borra los PDF recién subidos (no quedaron registrados en ningún lado).
 *
 * PERMISOS: Gerente (cualquiera) y Capacitador (solo las propias).
 * REGLA DE NEGOCIO (decidido con Lucas, 2026-10-17): el cierre es explícito (botón "Cerrar y generar certificados").
 * REGLA DE NEGOCIO: el PDF es inmutable; NUNCA sobrescribir un archivo existente (auditoría YPF).
 * REGLA DE NEGOCIO: no se inventan datos: sin legajo ni puntaje (el sistema solo guarda aprobado / no aprobado).
 *   La vigencia sale de training_topics.periodicidad_meses (misma fuente que Vencimientos, 0021); si el tema no
 *   vence, el pie dice "Sin vencimiento".
 * Configuración por secrets (todas opcionales; si falta una, esa parte se omite del PDF):
 *   PUBLIC_APP_URL (dominio de producción, para el QR) · EMPRESA_CUIT · EMPRESA_DOMICILIO.
 */

import { handleCors } from '../_shared/cors.ts';
import { requireRole } from '../_shared/auth.ts';
import { HttpError, badRequest, conflict, errorToResponse, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { addMonths, buildPdf, hoyAr, loadShared } from '../_shared/certificate-pdf.ts';

const FN = 'generate-certificates';
const BUCKET = 'certificados-pdf';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface TrainingRow {
  id: string;
  numero_registro: number;
  fecha_dictado: string;
  duracion_real: number;
  capacitador_id: string;
  estado: 'activa' | 'anulada';
  tiene_certificados: boolean;
  training_topics: { nombre: string; periodicidad_meses: number | null } | null;
  profiles: { nombre: string } | null;
  training_attendees: {
    id: string;
    resultado: 'aprobado' | 'no_aprobado';
    personnel: { dni: string; nombre: string; apellido: string; positions: { nombre: string } | null } | null;
  }[];
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  const subidos: string[] = [];
  const admin = adminClient();
  try {
    const caller = await requireRole(req, ['gerente', 'capacitador']);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');

    const body = await readJsonLimited(req, 1024);
    const trainingId = typeof body.trainingId === 'string' ? body.trainingId : '';
    if (!UUID_RE.test(trainingId)) throw badRequest('Capacitación inválida');

    // Con service role: los permisos se chequean acá abajo a mano.
    const { data, error } = await admin
      .from('trainings')
      .select(
        'id, numero_registro, fecha_dictado, duracion_real, capacitador_id, estado, tiene_certificados, ' +
          'training_topics(nombre, periodicidad_meses), profiles(nombre), ' +
          'training_attendees(id, resultado, personnel(dni, nombre, apellido, positions(nombre)))',
      )
      .eq('id', trainingId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer la capacitación');
    const t = data as unknown as TrainingRow | null;

    // PERMISOS: el Capacitador solo sobre las propias (a una ajena responde como si no existiera).
    if (!t || (caller.rol === 'capacitador' && t.capacitador_id !== caller.id)) throw notFound('La capacitación no existe');
    if (t.estado === 'anulada') throw conflict('La capacitación está anulada: no se generan certificados');
    if (t.tiene_certificados) throw conflict('La capacitación ya tiene certificados generados');

    const aprobados = t.training_attendees.filter((a) => a.resultado === 'aprobado' && a.personnel);
    if (aprobados.length === 0) throw badRequest('No hay asistentes aprobados: no hay certificados para generar');

    const emitido = hoyAr();
    const shared = await loadShared(admin, FN);
    const periodicidad = t.training_topics?.periodicidad_meses ?? null;

    const items: { id: string; attendee_id: string; storage_path: string; signature_id: string | null }[] = [];
    for (const a of aprobados) {
      const p = a.personnel!;
      // El id se define acá (y no en la base) porque el QR del PDF tiene que apuntar a él.
      const certId = crypto.randomUUID();
      const pdf = await buildPdf(
        {
          id: certId,
          nombreCompleto: `${p.nombre} ${p.apellido}`,
          dni: p.dni,
          puesto: p.positions?.nombre ?? null,
          tema: t.training_topics?.nombre ?? 'Capacitación',
          fecha: t.fecha_dictado,
          venceEl: periodicidad ? addMonths(t.fecha_dictado, periodicidad) : null,
          vigenciaMeses: periodicidad,
          duracion: Number(t.duracion_real),
          capacitador: t.profiles?.nombre ?? '—',
          nroRegistro: t.numero_registro,
          emitido,
        },
        shared,
      );
      // Nombre único por archivo: nunca se pisa un PDF existente (upsert: false además lo impide).
      const path = `${t.numero_registro}/${a.id}/${crypto.randomUUID()}.pdf`;
      const { error: upError } = await admin.storage
        .from(BUCKET)
        .upload(path, pdf, { contentType: 'application/pdf', upsert: false });
      if (upError) throw new HttpError(500, 'No se pudo guardar un certificado');
      subidos.push(path);
      items.push({ id: certId, attendee_id: a.id, storage_path: path, signature_id: shared.signature?.id ?? null });
    }

    const { error: rpcError } = await admin.rpc('finalize_certificates', { p_training_id: t.id, p_items: items });
    if (rpcError) {
      if (rpcError.hint === '409') throw conflict(rpcError.message);
      if (rpcError.hint === '404') throw notFound(rpcError.message);
      throw new HttpError(500, 'No se pudieron registrar los certificados');
    }

    log(FN, 'info', 'certificados generados', { trainingId: t.id, generados: items.length, por: caller.id });
    return jsonResponse(200, { generados: items.length });
  } catch (err) {
    // Si algo falló después de subir PDFs, no quedaron registrados: se borran para no dejar archivos huérfanos.
    if (subidos.length > 0) {
      const { error: rmError } = await admin.storage.from(BUCKET).remove(subidos);
      if (rmError) log(FN, 'warn', 'no se pudieron borrar PDFs huérfanos', { paths: subidos });
    }
    log(FN, 'error', 'falló', { error: String(err) });
    return errorToResponse(err);
  }
});
