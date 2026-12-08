/**
 * change-password — Cambio de contraseña propio (primer ingreso, perfil o enlace de recuperación).
 *
 * POST { actual?, nueva } → 200
 * Errores: 400 · 401 · 403 · 405 · 429.
 *
 * PERMISOS: cualquier usuario con sesión, incluso con contraseña provisoria; solo sobre su propia cuenta.
 * REGLA DE NEGOCIO: pide la contraseña actual, salvo que la sesión venga de un enlace de recuperación por email.
 * REGLA DE NEGOCIO: queda registrado en password_events.
 */

import { handleCors } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { anonClient, claveIntentos, contarIntento, olvidarIntentos, passwordValida } from '../_shared/accounts.ts';

const FN = 'change-password';

/** Método de autenticación de la sesión (claim `amr`). El token ya lo validó requireUser. */
function esRecuperacion(jwt: string): boolean {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const amr: { method?: string }[] = Array.isArray(payload.amr) ? payload.amr : [];
    return amr.some((a) => a.method === 'recovery' || a.method === 'otp');
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireUser(req, { allowPasswordChange: true });
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 2048);
    const { actual, nueva } = body;
    if (!passwordValida(nueva)) throw badRequest('La contraseña nueva tiene que tener entre 8 y 72 caracteres');

    const recuperacion = esRecuperacion(caller.jwt);
    if (!recuperacion) {
      if (typeof actual !== 'string' || !actual) throw badRequest('Ingresá tu contraseña actual');
      if (actual === nueva) throw badRequest('La contraseña nueva tiene que ser distinta de la actual');
      const clave = await claveIntentos('cambio', caller.id);
      await contarIntento(clave, 5, 15, 'Demasiados intentos. Probá de nuevo en 15 minutos.');
      const { error } = await anonClient().auth.signInWithPassword({ email: caller.email, password: actual });
      if (error) throw badRequest('La contraseña actual no es correcta');
      await olvidarIntentos(clave);
    }

    const admin = adminClient();
    const { error } = await admin.auth.admin.updateUserById(caller.id, { password: nueva });
    if (error) {
      if (error.code === 'weak_password') throw badRequest('La contraseña es demasiado débil');
      if (error.code === 'same_password') throw badRequest('La contraseña nueva tiene que ser distinta de la anterior');
      throw new HttpError(500, 'No se pudo cambiar la contraseña');
    }
    const { error: perfilError } = await admin.from('profiles').update({ must_change_password: false }).eq('id', caller.id);
    if (perfilError) throw new HttpError(500, 'La contraseña cambió, pero no se pudo actualizar el perfil. Probá de nuevo.');
    await admin.from('password_events').insert({
      user_id: caller.id,
      actor_id: caller.id,
      accion: recuperacion ? 'recuperacion_email' : 'cambio',
    });
    return jsonResponse(200, { ok: true });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
