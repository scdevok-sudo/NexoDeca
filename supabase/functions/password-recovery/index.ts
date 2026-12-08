/**
 * password-recovery — "Olvidé mi contraseña" por DNI (F10).
 *
 * POST { dni } → 200 siempre con el mismo mensaje.
 * Si la persona tiene un email real, dispara el flujo nativo de recuperación de Supabase Auth hacia ese email.
 * Si no, no hace nada: la contraseña la resetea el Gerente desde Personal.
 *
 * PERMISOS: pública (verify_jwt = false), con tope por DNI y por IP.
 * REGLA DE NEGOCIO: no revela si el DNI existe ni si tiene email.
 * Requiere en Supabase: SMTP propio y `<ALLOWED_ORIGIN>/restablecer` en Auth → URL Configuration → Redirect URLs.
 */

import { handleCors } from '../_shared/cors.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { normalizeDni } from '../_shared/validation.ts';
import {
  anonClient,
  claveIntentos,
  clientIp,
  contarIntento,
  cuentaPorDni,
  emailInterno,
  esEmailInterno,
} from '../_shared/accounts.ts';

const FN = 'password-recovery';
const RESPUESTA =
  'Si tu cuenta tiene un email cargado, te mandamos un enlace. Si no te llega, pedile al Gerente que te resetee la contraseña.';
const LIMITE = 'Ya pediste varios enlaces. Esperá un rato antes de volver a intentar.';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 512);
    const dni = typeof body.dni === 'string' ? normalizeDni(body.dni) : null;
    if (!dni) throw badRequest('El DNI tiene que tener 7 u 8 dígitos');

    await contarIntento(await claveIntentos('rec-ip', clientIp(req)), 20, 60, LIMITE);
    await contarIntento(await claveIntentos('rec', dni), 3, 60, LIMITE);

    const cuenta = await cuentaPorDni(dni);
    if (cuenta) {
      let email = cuenta.email;
      // Las cuentas que administra el sistema siguen al email que figure hoy en Personal.
      const deseado = cuenta.persona.email ?? (esEmailInterno(email) ? email : emailInterno());
      if (cuenta.emailDesdePersonal && deseado !== email) {
        const { error } = await adminClient().auth.admin.updateUserById(cuenta.userId, {
          email: deseado,
          email_confirm: true,
        });
        if (error) log(FN, 'warn', 'no se pudo actualizar el email de la cuenta', { userId: cuenta.userId });
        else email = deseado;
      }
      if (!esEmailInterno(email)) {
        const origen = Deno.env.get('ALLOWED_ORIGIN')?.trim();
        const { error } = await anonClient().auth.resetPasswordForEmail(
          email,
          origen ? { redirectTo: `${origen}/restablecer` } : {},
        );
        if (error) log(FN, 'warn', 'no se pudo enviar el email de recuperación', { userId: cuenta.userId, code: error.code });
      }
    }
    return jsonResponse(200, { message: RESPUESTA });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
