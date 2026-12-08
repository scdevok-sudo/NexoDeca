/**
 * ops-report — PDF de una OPS o del reporte mensual de OPS (F8).
 *
 * POST { opId }                       → PDF de esa OPS, con la firma si está
 * POST { mes: 'AAAA-MM', tipo? }      → PDF con todas las OPS del mes (sin las anuladas)
 * Respuesta: { url, nombre } — enlace firmado que vence a los 7 días, para descargar o reenviar.
 * Errores: 400 · 401 · 403 · 404 · 405.
 *
 * PERMISOS: los cuatro roles. Se lee con el JWT del usuario: RLS decide qué OPS entran (Gerente y Resp. de Seg. e
 *   Higiene todas; Supervisor y Capacitador las propias).
 * REGLA DE NEGOCIO: el enlace da acceso a quien lo tenga hasta que vence (incluye nombres de personas observadas).
 */

import { handleCors } from '../_shared/cors.ts';
import { ROLES, requireRole } from '../_shared/auth.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient, userClient } from '../_shared/supabase.ts';
import { buildOpsPdf, type OpRow } from './build.ts';

const FN = 'ops-report';
const BUCKET = 'reportes-ops';
const TTL_SECONDS = 7 * 24 * 60 * 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireRole(req, [...ROLES]);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 512);

    const db = userClient(caller.jwt);
    let query = db
      .from('ops')
      .select(
        'numero, fecha, tipo, estado, autor_nombre, observado_nombre, supervisor_nombre, responsable_nombre, obra, tarea, ' +
          'observacion, accion_inmediata, accion_correctiva, medida_preventiva, plazo, anulada_at, ' +
          'op_selected_behaviors(op_behaviors(nombre)), op_signatures(png)',
      )
      .order('numero')
      .limit(500);

    let titulo: string;
    let nombre: string;
    const opId = typeof body.opId === 'string' ? body.opId : '';
    if (opId) {
      if (!UUID_RE.test(opId)) throw badRequest('OPS inválida');
      query = query.eq('id', opId);
      titulo = 'Observación Preventiva de Seguridad';
      nombre = 'ops';
    } else {
      const mes = typeof body.mes === 'string' ? body.mes : '';
      if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mes)) throw badRequest('Elegí el mes del reporte');
      const [anio, m] = mes.split('-').map(Number);
      const hasta = new Date(Date.UTC(anio, m, 0)).toISOString().slice(0, 10);
      query = query.gte('fecha', `${mes}-01`).lte('fecha', hasta).is('anulada_at', null);
      if (body.tipo === 'positiva' || body.tipo === 'negativa') query = query.eq('tipo', body.tipo);
      titulo = `Reporte de OPS ${String(m).padStart(2, '0')}/${anio}`;
      nombre = `reporte-ops-${mes}`;
    }

    const { data, error } = await query;
    if (error) throw new HttpError(500, 'No se pudieron leer las OPS');
    const rows = (data ?? []) as unknown as OpRow[];
    if (rows.length === 0) throw notFound('No hay OPS para ese reporte');
    if (opId) nombre = `ops-${rows[0].numero}`;

    const bytes = await buildOpsPdf(titulo, rows);
    const admin = adminClient();
    const path = `${crypto.randomUUID()}/${nombre}.pdf`;
    const { error: upError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: 'application/pdf' });
    if (upError) throw new HttpError(500, 'No se pudo guardar el PDF');
    const { data: signed, error: signError } = await admin.storage.from(BUCKET).createSignedUrl(path, TTL_SECONDS);
    if (signError || !signed) throw new HttpError(500, 'No se pudo preparar el enlace');

    log(FN, 'info', 'pdf generado', { por: caller.id, ops: rows.length });
    return jsonResponse(200, { url: signed.signedUrl, nombre: `${nombre}.pdf` });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'falló', { error: String(err) });
    return errorToResponse(err);
  }
});
