/**
 * _shared/cors.ts — Headers CORS y manejo del preflight (OPTIONS).
 * Módulo: Setup (helper compartido de Edge Functions). Endurecido desde M1.
 *
 * Los orígenes permitidos salen del secret ALLOWED_ORIGINS: una LISTA separada por comas, la primera es la del sitio
 * publicado (se usa para los links que arma el servidor: QR, recuperación de contraseña). Ejemplo:
 *   ALLOWED_ORIGINS=https://nexo-deca.vercel.app,http://localhost:5173
 * Si no está, se usa ALLOWED_ORIGIN (un solo origen), como antes: las funciones viejas siguen andando.
 * (supabase secrets set ALLOWED_ORIGINS=... / supabase/functions/.env en local)
 *
 * El navegador manda su Origin; se contesta con ese mismo origen SOLO si está en la lista. Si no está, o si no hay
 * lista, no se refleja nada que no esté permitido (falla cerrado, nunca '*').
 * REGLA DE NEGOCIO: no dejar localhost en la lista de producción cuando el sistema tenga datos reales de Deca.
 */

const limpiar = (o: string) => o.trim().replace(/\/+$/, '');
const permitidos = (Deno.env.get('ALLOWED_ORIGINS') || Deno.env.get('ALLOWED_ORIGIN') || '')
  .split(',')
  .map(limpiar)
  .filter(Boolean);
if (permitidos.length === 0) console.warn(JSON.stringify({ fn: 'cors', level: 'warn', message: 'Falta ALLOWED_ORIGINS' }));

/** Origen del sitio publicado (el primero de la lista), para armar links desde el servidor. */
export const appOrigin = permitidos[0] ?? '';

// El origen de la request en curso. Se fija en handleCors(req), que toda función llama primero.
// Si dos requests de orígenes distintos se cruzan en el mismo instante, a lo sumo una sale con el origen del otro
// (que también está permitido) y el navegador la rechaza: nunca se emite un origen que no esté en la lista.
let origenActual = appOrigin;

function origenPara(req: Request): string {
  const origin = limpiar(req.headers.get('Origin') ?? '');
  return permitidos.includes(origin) ? origin : appOrigin;
}

export function corsHeaders(): Record<string, string> {
  return {
    ...(origenActual ? { 'Access-Control-Allow-Origin': origenActual } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/** Devuelve una Response si es un preflight; null si hay que seguir procesando. */
export function handleCors(req: Request): Response | null {
  origenActual = origenPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders() });
  return null;
}
