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
import { HttpError, badRequest, errorToResponse, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { emitirCertificados } from '../_shared/issue-certificates.ts';

const FN = 'generate-certificates';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireRole(req, ['gerente', 'capacitador']);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');

    const body = await readJsonLimited(req, 1024);
    const trainingId = typeof body.trainingId === 'string' ? body.trainingId : '';
    if (!UUID_RE.test(trainingId)) throw badRequest('Capacitación inválida');

    const { data: t, error } = await adminClient()
      .from('trainings')
      .select('capacitador_id')
      .eq('id', trainingId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer la capacitación');
    // PERMISOS: el Capacitador solo sobre las propias (a una ajena responde como si no existiera).
    if (!t || (caller.rol === 'capacitador' && t.capacitador_id !== caller.id)) throw notFound('La capacitación no existe');

    const generados = await emitirCertificados(trainingId, FN);
    log(FN, 'info', 'certificados generados', { trainingId, generados, por: caller.id });
    return jsonResponse(200, { generados });
  } catch (err) {
    log(FN, 'error', 'falló', { error: String(err) });
    return errorToResponse(err);
  }
});
