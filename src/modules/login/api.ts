/**
 * api.ts — Funciones que hablan con Supabase / Edge Functions.
 * Módulo: M1 · Login y sesiones (spec §1)
 *
 * PERMISOS: se verifican en RLS / Edge Functions; acá no alcanza con chequear el rol.
 * REGLA DE NEGOCIO: el rol sale SIEMPRE de la tabla profiles (nunca de user_metadata, que el usuario puede editar).
 */

import { supabase } from '../../lib/supabase';
import { queryClient } from '../../lib/queryClient';
import { ApiError, fromFunctionsError } from '../../lib/apiError';
import type { Role } from '../../types/common';
import { TODOS_LOS_ROLES } from '../../lib/constants';
import type { AuthUser, LoginInput, CreateTrainerInput } from './types';
import { createTrainerSchema, loginSchema } from './schemas';

interface ProfileRow {
  nombre: string;
  rol: Role;
  must_change_password: boolean;
  is_developer: boolean;
}

/** Cómo se ingresó (para el modo desarrollador, que solo aplica entrando con email). */
const METODO_KEY = 'sgi-metodo-ingreso';

/**
 * Lee el perfil (nombre + rol) del usuario. Devuelve null si no tiene perfil o el rol no es válido.
 * PERMISOS: RLS de profiles deja leer el propio perfil.
 */
export async function fetchProfile(userId: string, email: string): Promise<AuthUser | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('nombre, rol, must_change_password, is_developer')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new ApiError(500, 'No se pudo cargar el perfil');
  const row = data as ProfileRow | null;
  if (!row || !TODOS_LOS_ROLES.includes(row.rol)) return null;
  if (!row.must_change_password) {
    // auth_role() da null si la persona está dada de baja: no entra.
    const activo = await supabase.rpc('auth_role');
    if (activo.error) throw new ApiError(500, 'No se pudo verificar el acceso');
    if (!activo.data) return null;
  }
  return {
    id: userId,
    email,
    nombre: row.nombre,
    rol: row.rol,
    mustChangePassword: row.must_change_password,
    isDeveloperMode: row.is_developer && localStorage.getItem(METODO_KEY) === 'email',
  };
}

/**
 * POST functions/login — DNI o email + contraseña.
 * PERMISOS: público. El bloqueo por intentos lo hace la Edge Function.
 * Errores: 400 datos inválidos · 401 credenciales incorrectas · 403 usuario sin rol · 429 demasiados intentos.
 */
export async function login(input: LoginInput): Promise<AuthUser> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, 'Ingresá tu DNI o email y la contraseña');
  const { identificador, password } = parsed.data;
  const porEmail = identificador.includes('@');
  localStorage.setItem(METODO_KEY, porEmail ? 'email' : 'dni');

  const { data, error } = await supabase.functions.invoke<{ access_token: string; refresh_token: string }>('login', {
    body: { identificador, password },
  });
  let session;
  if (!error && data) {
    const set = await supabase.auth.setSession(data);
    if (set.error) throw new ApiError(401, 'No se pudo iniciar la sesión');
    session = set.data.session;
  } else {
    const apiError = await fromFunctionsError(error);
    // Si la función no está desplegada o no responde, el ingreso por email sigue andando como antes.
    if (!porEmail || (apiError.status !== 404 && apiError.status !== 503)) throw apiError;
    const direct = await supabase.auth.signInWithPassword({ email: identificador.toLowerCase(), password });
    if (direct.error) throw new ApiError(401, 'Email o contraseña incorrectos');
    session = direct.data.session;
  }

  const user = session ? await fetchProfile(session.user.id, session.user.email ?? '') : null;
  if (!user) {
    // Cuenta de Auth sin perfil/rol: no se le deja entrar.
    await supabase.auth.signOut();
    throw new ApiError(403, 'Tu usuario no tiene un rol asignado. Consultá con el Gerente.');
  }
  return user;
}

/** POST functions/password-recovery — PERMISOS: público. La respuesta no revela si el DNI existe. */
export async function requestPasswordRecovery(dni: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ message: string }>('password-recovery', { body: { dni } });
  if (error) throw await fromFunctionsError(error);
  return data?.message ?? '';
}

/** ¿La cuenta usa el email interno (@sin-email.invalid)? O sea, la persona todavía no cargó el suyo. */
export async function sinEmailPropio(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.email?.endsWith('@sin-email.invalid') ?? false;
}

/** POST functions/change-password — PERMISOS: la propia cuenta (lo verifica la Edge Function). */
export async function changePassword(input: { actual?: string; nueva: string; email?: string }): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const { data: respuesta, error } = await supabase.functions.invoke<{ email?: string }>('change-password', { body: input });
  if (error) throw await fromFunctionsError(error);
  // Si en este paso cargó su email, la cuenta pasa a ingresar con ese.
  const email = respuesta?.email ?? data.session?.user.email;
  // Cambiar la contraseña desde el servidor cierra todas las sesiones: se abre una nueva con la que acaba de elegir.
  if (email) await supabase.auth.signInWithPassword({ email, password: input.nueva });
}

/**
 * POST /auth/logout
 * PERMISOS: Gerente, Capacitador
 * Limpia el cache de react-query para que el próximo usuario no vea datos del anterior.
 * Si falla la revocación en el servidor (sin red), igual borra la sesión local para no dejar el token guardado.
 */
export async function logout(): Promise<void> {
  localStorage.removeItem(METODO_KEY);
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: 'local' });
  queryClient.clear();
}

/**
 * GET /auth/me
 * PERMISOS: Gerente, Capacitador
 * getUser() valida el token contra Supabase Auth (getSession() solo lee el storage local).
 */
export async function getMe(): Promise<AuthUser | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return fetchProfile(data.user.id, data.user.email ?? '');
}

/**
 * POST functions/create-trainer-user
 * PERMISOS: Gerente (lo verifica la Edge Function, no este código).
 * Errores: 400 · 401 · 403 · 409 email ya registrado.
 * TODO(consultar a Santi): este endpoint no figura en la sección API de la spec, pero §1 pide que el Gerente cree cuentas.
 */
export async function createTrainerUser(input: CreateTrainerInput): Promise<AuthUser> {
  const parsed = createTrainerSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, 'Datos inválidos');

  const { data, error } = await supabase.functions.invoke<AuthUser>('create-trainer-user', { body: parsed.data });
  if (error) throw await fromFunctionsError(error);
  if (!data) throw new ApiError(500, 'Respuesta vacía del servidor');
  return data;
}
