/**
 * _shared/validation.ts — Validaciones del servidor (repiten las de zod del frontend).
 * Módulo: compartido (creado desde M1/M2). Mantener en sync con src/modules/personnel/schemas.ts
 * y src/modules/login/schemas.ts.
 */

/** Nombre/apellido: arranca con letra → bloquea inyección de fórmulas (=, +, -, @) al exportar a Excel. */
const NAME_RE = /^\p{L}[\p{L}\s'.-]*$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeDni(raw: string): string | null {
  const dni = raw.trim().replace(/[.\s]/g, '');
  return /^\d{7,8}$/.test(dni) ? dni : null;
}

export function normalizeName(raw: string, max = 80): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name.length >= 1 && name.length <= max && NAME_RE.test(name) ? name : null;
}

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}

/** Acepta AAAA-MM-DD o DD/MM/AAAA. Devuelve AAAA-MM-DD o null si la fecha no existe. */
export function normalizeDate(raw: string): string | null {
  const s = raw.trim();
  let iso: string | null = null;
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) iso = `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/** Hoy en Argentina como AAAA-MM-DD (la base valida las fechas con esta zona horaria). */
export function todayArgentina(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

/** Fecha de ingreso mínima (espejo del CHECK personnel_fecha_ingreso_piso, migración 0027). */
export const FECHA_INGRESO_MIN = '1950-01-01';

/** Lista cerrada de tipos de contrato (espejo del CHECK personnel_tipo_contrato_valido, migración 0028). */
export const TIPOS_CONTRATO = ['Obras eléctricas 2026', 'Retrofit', 'Ypf Luz', 'Proyecto NSE05'] as const;

function keyOf(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
}

/** Match case-insensitive (y sin acentos) contra los 4 valores. Devuelve el valor canónico o null si no matchea. */
export function normalizeTipoContrato(raw: string): (typeof TIPOS_CONTRATO)[number] | null {
  const k = keyOf(raw);
  return TIPOS_CONTRATO.find((t) => keyOf(t) === k) ?? null;
}
