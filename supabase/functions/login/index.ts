/**
 * login — Ingreso con DNI o email + contraseña (F10).
 *
 * POST { identificador, password } → { access_token, refresh_token }
 * Errores: 400 · 401 credenciales incorrectas · 405 · 429 bloqueado por intentos.
 *
 * PERMISOS: pública (verify_jwt = false). El rol se resuelve después, desde profiles.
 * REGLA DE NEGOCIO: 5 intentos fallidos seguidos bloquean ese DNI/email 15 minutos. Además hay un tope por IP,
 *   más alto porque en la empresa varios comparten la misma salida a internet.
 * REGLA DE NEGOCIO: la respuesta es la misma exista o no la cuenta.
 */

import { handleCors } from '../_shared/cors.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse, unauthorized } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { normalizeDni, normalizeEmail } from '../_shared/validation.ts';
import { anonClient, claveIntentos, clientIp, contarIntento, cuentaPorDni, olvidarIntentos } from '../_shared/accounts.ts';

const FN = 'login';
const MINUTOS = 15;
const BLOQUEADO = `Demasiados intentos fallidos. Probá de nuevo en ${MINUTOS} minutos o pedile al Gerente que te resetee la contraseña.`;
const INCORRECTO = 'DNI, email o contraseña incorrectos';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 2048);
    const raw = typeof body.identificador === 'string' ? body.identificador : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const porEmail = raw.includes('@');
    const id = porEmail ? normalizeEmail(raw) : normalizeDni(raw);
    if (!id || !password || password.length > 72) throw badRequest('Ingresá tu DNI o email y la contraseña');

    await contarIntento(await claveIntentos('ip', clientIp(req)), 40, MINUTOS, BLOQUEADO);
    const clave = await claveIntentos('login', id);
    await contarIntento(clave, 5, MINUTOS, BLOQUEADO);

    const email = porEmail ? id : (await cuentaPorDni(id))?.email;
    if (!email) throw unauthorized(INCORRECTO);
    const { data, error } = await anonClient().auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      if (error?.status === 429) throw new HttpError(429, BLOQUEADO);
      throw unauthorized(INCORRECTO);
    }

    await olvidarIntentos(clave);
    return jsonResponse(200, {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (err) {
    // Sin DNI, email ni contraseña en los logs.
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
