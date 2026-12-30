/**
 * change-password — Cambio de contraseña propio (primer ingreso, perfil o enlace de recuperación).
 *
 * POST { actual?, nueva, email? } → 200 { ok, email? }
 * Errores: 400 · 401 · 403 · 405 · 429.
 *
 * PERMISOS: cualquier usuario con sesión, incluso con contraseña provisoria; solo sobre su propia cuenta.
 * REGLA DE NEGOCIO: pide la contraseña actual, salvo que la sesión venga de un enlace de recuperación por email.
 * REGLA DE NEGOCIO: queda registrado en password_events.
 * REGLA DE NEGOCIO (reunión 29/12): en el primer ingreso, quien no tiene email (nómina importada) puede cargar el suyo.
 *   Solo si la cuenta todavía usa el email interno: acá no se cambia un email ya cargado.
 */

import { handleCors } from '../_shared/cors.ts';
import { requireUser } from '../_shared/auth.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { anonClient, claveIntentos, contarIntento, esEmailInterno, olvidarIntentos, passwordValida } from '../_shared/accounts.ts';
import { normalizeEmail } from '../_shared/validation.ts';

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
    let email: string | null = null;
    let personnelId: string | null = null;
    if (body.email !== undefined && body.email !== '') {
      email = normalizeEmail(body.email);
      if (!email) throw badRequest('El email no es válido');
      const { data: perfil } = await admin
        .from('profiles')
        .select('personnel_id, email_desde_personal, must_change_password')
        .eq('id', caller.id)
        .maybeSingle();
      if (!perfil?.personnel_id || !perfil.email_desde_personal || !perfil.must_change_password || !esEmailInterno(caller.email)) {
        throw badRequest('El email se cambia desde Personal');
      }
      personnelId = perfil.personnel_id;
      const { data: otra } = await admin.from('personnel').select('id').eq('email', email).maybeSingle();
      if (otra) throw badRequest('Ese email ya está en uso');
    }

    // Contraseña y email en una sola llamada: si el email está tomado, no cambia ninguno de los dos.
    const { error } = await admin.auth.admin.updateUserById(caller.id, {
      password: nueva,
      ...(email && { email, email_confirm: true }),
    });
    if (error) {
      if (error.code === 'email_exists') throw badRequest('Ese email ya está en uso');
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
    if (email) {
      const { error: emailError } = await admin.from('personnel').update({ email }).eq('id', personnelId!);
      // La cuenta ya quedó con el email: si no se pudo copiar a Personal, no se frena el ingreso.
      if (emailError) log(FN, 'warn', 'el email no se pudo copiar a Personal', { userId: caller.id });
    }
    return jsonResponse(200, { ok: true, ...(email && { email }) });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
