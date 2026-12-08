/**
 * course-actions — Lo que un curso online necesita del servidor (F13).
 *
 * POST { accion: 'rendir', assignmentId, respuestas } → { puntaje, aprobado, intentos_restantes }  Corrige y, si
 *   aprueba, emite el certificado en el mismo pedido.
 * POST { accion: 'certificado', assignmentId } → { url }   Emite (si falta) y devuelve el certificado de un aprobado.
 * POST { accion: 'qr', courseId }              → { svg, url }  QR que lleva al curso, pasando por el login.
 * Errores: 400 · 401 · 403 · 404 · 405 · 409.
 *
 * PERMISOS: 'certificado' → la propia persona, o Gerente y Capacitador. 'qr' → Gerente y Capacitador.
 * REGLA DE NEGOCIO: el QR no da acceso por sí solo: abre la app, que pide DNI y contraseña.
 */

import qrcode from 'npm:qrcode-generator@1.4.4';
import { handleCors } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { HttpError, badRequest, conflict, errorToResponse, forbidden, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient, userClient } from '../_shared/supabase.ts';
import { emitirCertificados } from '../_shared/issue-certificates.ts';

const FN = 'course-actions';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const URL_TTL_SECONDS = 600;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireUser(req);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 8192);
    const gestiona = caller.rol === 'gerente' || caller.rol === 'capacitador';

    if (body.accion === 'rendir') {
      const id = typeof body.assignmentId === 'string' ? body.assignmentId : '';
      if (!UUID_RE.test(id)) throw badRequest('Asignación inválida');
      // PERMISOS: con el JWT de la persona; submit_exam valida que la asignación sea suya y corrige en la base.
      const { data, error } = await userClient(caller.jwt).rpc('submit_exam', {
        p_assignment_id: id,
        p_respuestas: body.respuestas ?? {},
      });
      if (error) {
        if (error.hint === '404') throw notFound(error.message);
        if (error.hint === '409') throw conflict(error.message);
        if (error.code === 'P0001') throw badRequest(error.message);
        throw new HttpError(500, 'No se pudo corregir la evaluación');
      }
      const resultado = data as { puntaje: number; aprobado: boolean; intentos_restantes: number };
      if (resultado.aprobado) {
        // Si el PDF fallara, la aprobación ya quedó: se genera al pedir la descarga.
        const { data: a } = await adminClient().from('course_assignments').select('training_id').eq('id', id).single();
        await emitirCertificados(a!.training_id, FN).catch((err) => {
          log(FN, 'warn', 'certificado pendiente', { error: String(err) });
        });
      }
      return jsonResponse(200, resultado);
    }

    if (body.accion === 'qr') {
      if (!gestiona) throw forbidden();
      const courseId = typeof body.courseId === 'string' ? body.courseId : '';
      if (!UUID_RE.test(courseId)) throw badRequest('Curso inválido');
      const origen = (Deno.env.get('PUBLIC_APP_URL') || Deno.env.get('ALLOWED_ORIGIN') || '').trim().replace(/\/+$/, '');
      if (!origen) throw new HttpError(500, 'Falta configurar la dirección del sitio');
      const url = `${origen}/mis-cursos/curso/${courseId}`;
      const qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      return jsonResponse(200, { url, svg: qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true }) });
    }

    if (body.accion !== 'certificado') throw badRequest('Acción inválida');
    const assignmentId = typeof body.assignmentId === 'string' ? body.assignmentId : '';
    if (!UUID_RE.test(assignmentId)) throw badRequest('Asignación inválida');

    const admin = adminClient();
    const { data: asignacion, error } = await admin
      .from('course_assignments')
      .select('person_id, training_id')
      .eq('id', assignmentId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer la asignación');
    const { data: perfil } = await admin.from('profiles').select('personnel_id').eq('id', caller.id).maybeSingle();
    if (!asignacion || (!gestiona && asignacion.person_id !== perfil?.personnel_id)) throw notFound('No existe esa asignación');
    if (!asignacion.training_id) throw conflict('El curso todavía no está aprobado');

    const { data: training } = await admin
      .from('trainings')
      .select('tiene_certificados')
      .eq('id', asignacion.training_id)
      .maybeSingle();
    if (training && !training.tiene_certificados) {
      await emitirCertificados(asignacion.training_id, FN).catch((err) => {
        // Dos pedidos a la vez: el segundo encuentra la capacitación ya cerrada.
        if (!(err instanceof HttpError && err.status === 409)) throw err;
      });
    }

    const { data: asistencia } = await admin
      .from('training_attendees')
      .select('id, certificates(storage_path, numero_registro, estado)')
      .eq('training_id', asignacion.training_id)
      .eq('person_id', asignacion.person_id)
      .maybeSingle();
    const certificado = (
      asistencia?.certificates as unknown as { storage_path: string; numero_registro: number; estado: string }[] | undefined
    )?.find((c) => c.estado === 'vigente');
    if (!certificado) throw notFound('Todavía no hay certificado');

    const { data: signed, error: signError } = await admin.storage
      .from('certificados-pdf')
      .createSignedUrl(certificado.storage_path, URL_TTL_SECONDS, {
        download: `certificado-${certificado.numero_registro}.pdf`,
      });
    if (signError || !signed) throw new HttpError(500, 'No se pudo preparar la descarga');
    log(FN, 'info', 'certificado entregado', { por: caller.id });
    return jsonResponse(200, { url: signed.signedUrl });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'falló', { error: String(err) });
    return errorToResponse(err);
  }
});
