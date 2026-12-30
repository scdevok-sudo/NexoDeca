/**
 * lib/dates.ts — Helpers de fechas compartidos por los schemas de zod.
 */

/** Hoy como AAAA-MM-DD en hora local (la base valida con hora de Argentina, que es la del usuario). */
export function todayISO(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Pisos de fecha (espejo de los CHECK de la migración 0027). */
export const FECHA_INGRESO_MIN = '1950-01-01';
export const FECHA_DICTADO_MIN = '2020-01-01';

/** Fecha de ingreso de quien se importó sin ese dato (la planilla de nómina no la trae). Se muestra "A completar". */
export const FECHA_SIN_DATO = FECHA_INGRESO_MIN;
