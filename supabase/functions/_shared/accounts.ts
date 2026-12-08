/**
 * _shared/accounts.ts — Helpers de cuentas (F10 · acceso por DNI): email interno, contraseña provisoria y bloqueo.
 */

import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import { HttpError } from './errors.ts';
import { adminClient } from './supabase.ts';

/** `.invalid` está reservado (RFC 2606): nunca llega a ningún buzón. */
const DOMINIO_INTERNO = '@sin-email.invalid';
export const emailInterno = () => crypto.randomUUID() + DOMINIO_INTERNO;
export const esEmailInterno = (email: string) => email.endsWith(DOMINIO_INTERNO);

/** Sin caracteres que se confundan al pasarla a mano o por WhatsApp (0/O, 1/l/I). */
const ALFABETO = 'abcdefghjkmnpqrstuvwxyz23456789';
export function passwordProvisoria(largo = 10): string {
  // El resto de 2^32 / 31 deja un sesgo despreciable.
  return Array.from(crypto.getRandomValues(new Uint32Array(largo)), (n) => ALFABETO[n % ALFABETO.length]).join('');
}

/** 72 es el límite de bcrypt en Supabase Auth. */
export const passwordValida = (p: unknown): p is string => typeof p === 'string' && p.length >= 8 && p.length <= 72;

/** Cliente anónimo descartable, para verificar una contraseña sin tocar ninguna sesión. */
export function anonClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function hash(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'sin-ip';

export const claveIntentos = (tipo: string, valor: string) => hash(`${tipo}:${valor}`);

/** 429 si la clave está bloqueada (RPC login_attempt, 0032). */
export async function contarIntento(clave: string, max: number, minutos: number, mensaje: string): Promise<void> {
  const { data, error } = await adminClient().rpc('login_attempt', { p_clave: clave, p_max: max, p_minutos: minutos });
  if (error) throw new HttpError(500, 'No se pudo verificar el intento');
  if (data !== true) throw new HttpError(429, mensaje);
}

export async function olvidarIntentos(clave: string): Promise<void> {
  await adminClient().from('login_attempts').delete().eq('clave', clave);
}

/** Cuenta (id de Auth, perfil y email) de una persona por su DNI. null si no tiene acceso. */
export async function cuentaPorDni(dni: string) {
  const admin = adminClient();
  const { data: persona, error } = await admin.from('personnel').select('id, email, activo').eq('dni', dni).maybeSingle();
  if (error) throw new HttpError(500, 'No se pudo verificar la cuenta');
  if (!persona?.activo) return null;
  const { data: perfil, error: perfilError } = await admin
    .from('profiles')
    .select('id, email_desde_personal')
    .eq('personnel_id', persona.id)
    .maybeSingle();
  if (perfilError) throw new HttpError(500, 'No se pudo verificar la cuenta');
  if (!perfil) return null;
  const { data: auth } = await admin.auth.admin.getUserById(perfil.id);
  if (!auth.user?.email) return null;
  return {
    userId: perfil.id as string,
    email: auth.user.email,
    persona,
    emailDesdePersonal: perfil.email_desde_personal as boolean,
  };
}
