/**
 * manage-account — El Gerente administra el acceso de una persona de la nómina (F10).
 *
 * POST { accion: 'crear', personnelId, rol, password? }   → { password }   (alta del acceso)
 * POST { accion: 'resetear', personnelId, password? }     → { password }   (contraseña provisoria nueva)
 * POST { accion: 'vincular', personnelId, userId }        → { ok }         (cuenta existente ↔ persona)
 * Errores: 400 · 401 · 403 · 404 · 405 · 409.
 *
 * PERMISOS: solo Gerente.
 * REGLA DE NEGOCIO: la contraseña que define o genera el Gerente es provisoria (se cambia en el primer ingreso).
 *   Se devuelve una sola vez para entregarla en mano; no se guarda ni se loguea.
 * REGLA DE NEGOCIO: al vincular una cuenta existente no se toca su email ni su contraseña.
 */

import { handleCors } from '../_shared/cors.ts';
import { ROLES, requireRole, type Role } from '../_shared/auth.ts';
import { HttpError, badRequest, conflict, errorToResponse, jsonResponse, notFound } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readJsonLimited } from '../_shared/body.ts';
import { adminClient } from '../_shared/supabase.ts';
import { claveIntentos, emailInterno, olvidarIntentos, passwordProvisoria, passwordValida } from '../_shared/accounts.ts';

const FN = 'manage-account';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireRole(req, ['gerente']);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');
    const body = await readJsonLimited(req, 2048);
    const personnelId = typeof body.personnelId === 'string' ? body.personnelId : '';
    if (!UUID_RE.test(personnelId)) throw badRequest('Persona inválida');

    const admin = adminClient();
    const { data: persona, error } = await admin
      .from('personnel')
      .select('id, dni, nombre, apellido, email, activo')
      .eq('id', personnelId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer la persona');
    if (!persona) throw notFound('La persona no existe');
    const { data: perfil } = await admin.from('profiles').select('id').eq('personnel_id', personnelId).maybeSingle();

    if (body.accion === 'vincular') {
      const userId = typeof body.userId === 'string' ? body.userId : '';
      if (!UUID_RE.test(userId)) throw badRequest('Cuenta inválida');
      if (perfil) throw conflict('Esta persona ya tiene un acceso');
      const { data, error: linkError } = await admin
        .from('profiles')
        .update({ personnel_id: personnelId })
        .eq('id', userId)
        .is('personnel_id', null)
        .select('id');
      if (linkError) throw new HttpError(500, 'No se pudo vincular la cuenta');
      if (!data?.length) throw conflict('Esa cuenta ya está vinculada a otra persona');
      log(FN, 'info', 'cuenta vinculada', { by: caller.id, userId });
      return jsonResponse(200, { ok: true });
    }

    if (!persona.activo) throw conflict('La persona está inactiva: reactivala antes de darle acceso');
    const definida = body.password;
    if (definida !== undefined && !passwordValida(definida)) {
      throw badRequest('La contraseña tiene que tener entre 8 y 72 caracteres');
    }
    const password = definida ?? passwordProvisoria();

    if (body.accion === 'crear') {
      const rol = body.rol as Role;
      if (!ROLES.includes(rol)) throw badRequest('Rol inválido');
      if (perfil) throw conflict('Esta persona ya tiene un acceso');
      const { data, error: createError } = await admin.auth.admin.createUser({
        email: persona.email ?? emailInterno(),
        password,
        email_confirm: true,
      });
      if (createError || !data.user) {
        if (createError?.code === 'email_exists') {
          throw conflict('Ya hay una cuenta con ese email: usá "Vincular una cuenta que ya existe"');
        }
        if (createError?.code === 'weak_password') throw badRequest('La contraseña es demasiado débil');
        throw new HttpError(500, 'No se pudo crear la cuenta');
      }
      const userId = data.user.id;
      const { error: profileError } = await admin.from('profiles').insert({
        id: userId,
        nombre: `${persona.nombre} ${persona.apellido}`,
        rol,
        personnel_id: personnelId,
        must_change_password: true,
        email_desde_personal: true,
      });
      if (profileError) {
        await admin.auth.admin.deleteUser(userId);
        throw new HttpError(500, 'No se pudo crear la cuenta');
      }
      await admin.from('password_events').insert({ user_id: userId, actor_id: caller.id, accion: 'alta' });
      log(FN, 'info', 'acceso creado', { by: caller.id, userId, rol });
      return jsonResponse(201, { password });
    }

    if (body.accion === 'resetear') {
      if (!perfil) throw notFound('Esta persona todavía no tiene acceso');
      if (perfil.id === caller.id) throw badRequest('Tu propia contraseña se cambia desde tu usuario, arriba a la derecha');
      // Primero el flag: si falla el cambio de contraseña, a lo sumo se le pide cambiarla.
      const { error: flagError } = await admin.from('profiles').update({ must_change_password: true }).eq('id', perfil.id);
      if (flagError) throw new HttpError(500, 'No se pudo resetear la contraseña');
      const { error: passError } = await admin.auth.admin.updateUserById(perfil.id, { password });
      if (passError) throw new HttpError(500, 'No se pudo resetear la contraseña');
      await olvidarIntentos(await claveIntentos('login', persona.dni));
      const { data: auth } = await admin.auth.admin.getUserById(perfil.id);
      if (auth.user?.email) await olvidarIntentos(await claveIntentos('login', auth.user.email));
      await admin.from('password_events').insert({ user_id: perfil.id, actor_id: caller.id, accion: 'reseteo_gerente' });
      log(FN, 'info', 'contraseña reseteada', { by: caller.id, userId: perfil.id });
      return jsonResponse(200, { password });
    }

    throw badRequest('Acción inválida');
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
