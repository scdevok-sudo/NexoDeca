/**
 * regenerate-certificate — Regenera el certificado de UN asistente, sin tocar la capacitación.
 * Módulo: M7 · Certificados (spec §7)
 *
 * POST JSON { attendeeId: uuid }   (training_attendees.id)
 * Respuesta: { id: uuid }  (el certificado nuevo)
 * Errores: 400 · 401 · 403 · 404 no existe (o es de otro capacitador) · 405 ·
 *   409 capacitación anulada / sin certificados / asistente no aprobado / sin certificado vigente.
 *
 * Qué hace:
 *  1. Valida permisos y estado (la RPC vuelve a validar todo dentro de la transacción).
 *  2. Arma el PDF con el mismo código que generate-certificates (_shared/certificate-pdf.ts): logo, firma EN USO hoy,
 *     QR al certificado nuevo, vigencia y el mismo nro de registro.
 *  3. Lo sube al bucket privado 'certificados-pdf' con un path NUEVO (nunca sobrescribe el PDF anterior).
 *  4. RPC regenerate_certificate (0030): el vigente pasa a 'reemplazado' y se inserta el nuevo 'vigente' con
 *     reemplaza_a. Si falla, borra el PDF recién subido (no quedó registrado en ningún lado).
 *
 * PERMISOS: Gerente (cualquiera) y Capacitador (solo las propias).
 * REGLA DE NEGOCIO: el PDF es inmutable y versionado: el viejo queda en el bucket y en el historial (auditoría YPF).
 */

import { handleCors } from '../_shared/cors.ts';
import { requireRole } from '../_shared/auth.ts';
import { HttpError, badRequest, conflict, errorToResponse, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { addMonths, buildPdf, hoyAr, loadShared } from '../_shared/certificate-pdf.ts';
import { esCursoOnline } from '../_shared/curso-online.ts';

const FN = 'regenerate-certificate';
const BUCKET = 'certificados-pdf';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AttendeeRow {
  id: string;
  resultado: 'aprobado' | 'no_aprobado';
  personnel: { dni: string; nombre: string; apellido: string; positions: { nombre: string } | null } | null;
  trainings: {
    numero_registro: number;
    fecha_dictado: string;
    duracion_real: number;
    temario: string | null;
    capacitador_id: string;
    estado: 'activa' | 'anulada';
    tiene_certificados: boolean;
    training_topics: { nombre: string; periodicidad_meses: number | null } | null;
    profiles: { nombre: string } | null;
  } | null;
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  let subido: string | null = null;
  const admin = adminClient();
  try {
    const caller = await requireRole(req, ['gerente', 'capacitador']);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');

    const body = await readJsonLimited(req, 1024);
    const attendeeId = typeof body.attendeeId === 'string' ? body.attendeeId : '';
    if (!UUID_RE.test(attendeeId)) throw badRequest('Asistente inválido');

    // Con service role: los permisos se chequean acá abajo a mano.
    const { data, error } = await admin
      .from('training_attendees')
      .select(
        'id, resultado, personnel(dni, nombre, apellido, positions(nombre)), ' +
          'trainings(numero_registro, fecha_dictado, duracion_real, temario, capacitador_id, estado, tiene_certificados, ' +
          'training_topics(nombre, periodicidad_meses), profiles(nombre))',
      )
      .eq('id', attendeeId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer el asistente');
    const a = data as unknown as AttendeeRow | null;
    const t = a?.trainings ?? null;

    // PERMISOS: el Capacitador solo sobre las propias (a una ajena responde como si no existiera).
    if (!a || !t || !a.personnel || (caller.rol === 'capacitador' && t.capacitador_id !== caller.id)) {
      throw notFound('El asistente no existe');
    }
    if (t.estado === 'anulada') throw conflict('La capacitación está anulada: no se regeneran certificados');
    if (!t.tiene_certificados) throw conflict('La capacitación todavía no tiene certificados generados');
    if (a.resultado !== 'aprobado') throw conflict('El asistente no aprobó esta capacitación');

    const { data: vigente, error: vError } = await admin
      .from('certificates')
      .select('id')
      .eq('training_attendee_id', a.id)
      .eq('estado', 'vigente')
      .maybeSingle();
    if (vError) throw new HttpError(500, 'No se pudo leer el certificado actual');
    if (!vigente) throw conflict('El asistente no tiene un certificado vigente para regenerar');

    const shared = await loadShared(admin, FN);
    const periodicidad = t.training_topics?.periodicidad_meses ?? null;
    const p = a.personnel;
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
        emitido: hoyAr(),
        online: esCursoOnline(t.temario),
      },
      shared,
    );

    // Path nuevo: nunca se pisa un PDF existente (upsert: false además lo impide).
    const path = `${t.numero_registro}/${a.id}/${crypto.randomUUID()}.pdf`;
    const { error: upError } = await admin.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: false });
    if (upError) throw new HttpError(500, 'No se pudo guardar el certificado');
    subido = path;

    const { error: rpcError } = await admin.rpc('regenerate_certificate', {
      p_attendee_id: a.id,
      p_storage_path: path,
      p_signature_id: shared.signature?.id ?? null,
      p_new_id: certId,
    });
    if (rpcError) {
      if (rpcError.hint === '409') throw conflict(rpcError.message);
      if (rpcError.hint === '404') throw notFound(rpcError.message);
      throw new HttpError(500, 'No se pudo registrar el certificado');
    }
    subido = null; // ya quedó registrado: no se borra.

    log(FN, 'info', 'certificado regenerado', { attendeeId: a.id, anterior: vigente.id, nuevo: certId, por: caller.id });
    return jsonResponse(200, { id: certId });
  } catch (err) {
    // Si falló después de subir el PDF, no quedó registrado: se borra para no dejar un archivo huérfano.
    if (subido) {
      const { error: rmError } = await admin.storage.from(BUCKET).remove([subido]);
      if (rmError) log(FN, 'warn', 'no se pudo borrar el PDF huérfano', { path: subido });
    }
    log(FN, 'error', 'falló', { error: String(err) });
    return errorToResponse(err);
  }
});
