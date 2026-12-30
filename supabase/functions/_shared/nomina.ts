/**
 * _shared/nomina.ts — Lectura de la planilla de nómina de Deca (reunión 29/12). Funciones puras, sin Supabase.
 * Columnas: OBRA | LEGAJO | DNI | NOMBRE Y APELLIDO | CATEGORIA.
 *
 * REGLA DE NEGOCIO: OBRA (celdas combinadas; futura asociación con contratos) y LEGAJO se ignoran por ahora.
 * REGLA DE NEGOCIO: "NOMBRE Y APELLIDO" viene como "Apellido, Nombre". CATEGORIA es el puesto, sin lista cerrada;
 *   si viene vacía, la persona entra con el puesto "Sin categoría" para corregirla después.
 * REGLA DE NEGOCIO: "Of. Especializado" y "Oficial Especializado" son el mismo puesto: "Of." se lee "Oficial".
 */

import { normalizeHeader, normalizeKey, type CsvRow } from './csv.ts';
import { badRequest } from './errors.ts';
import { normalizeDni, normalizeName } from './validation.ts';

export const SIN_CATEGORIA = 'Sin categoría';
const REQUIRED = ['dni', 'nombre_y_apellido', 'categoria'] as const;

export interface PersonaNomina {
  fila: number;
  dni: string;
  apellido: string;
  nombre: string;
  puesto: string;
  sinCategoria: boolean;
}

export interface Rejection {
  fila: number;
  motivo: string;
}

/** Clave para comparar puestos: sin mayúsculas, acentos ni espacios repetidos. */
export const puestoKey = (s: string) => normalizeKey(s).replace(/\s+/g, ' ');

export function parseNomina(rows: CsvRow[]): { personas: PersonaNomina[]; rechazados: Rejection[]; procesados: number } {
  const start = rows.findIndex((r) => r.cells.some((c) => normalizeHeader(c) === 'dni'));
  if (start === -1) throw badRequest('No se encontró la columna "DNI": la planilla tiene que tener OBRA, LEGAJO, DNI, NOMBRE Y APELLIDO y CATEGORIA');
  const header = rows[start].cells.map(normalizeHeader);
  const index = Object.fromEntries(REQUIRED.map((c) => [c, header.indexOf(c)])) as Record<(typeof REQUIRED)[number], number>;
  const falta = REQUIRED.find((c) => index[c] === -1);
  if (falta) throw badRequest(`Falta la columna "${falta.toUpperCase().replaceAll('_', ' ')}"`);

  const personas: PersonaNomina[] = [];
  const rechazados: Rejection[] = [];
  const vistos = new Map<string, number>();
  let procesados = 0;

  for (const { line, cells } of rows.slice(start + 1)) {
    const get = (c: (typeof REQUIRED)[number]) => (cells[index[c]] ?? '').trim();
    const dniRaw = get('dni');
    const completo = get('nombre_y_apellido');
    // Filas vacías o que solo tienen el nombre de la obra.
    if (!dniRaw && !completo) continue;
    procesados++;

    const dni = normalizeDni(dniRaw);
    const coma = completo.indexOf(',');
    const apellido = coma === -1 ? null : normalizeName(completo.slice(0, coma));
    const nombre = coma === -1 ? null : normalizeName(completo.slice(coma + 1));
    const categoria = get('categoria').replace(/\s+/g, ' ').replace(/^of\.\s*/i, 'Oficial ');

    const motivos: string[] = [];
    if (!dni) motivos.push('DNI inválido (7 u 8 dígitos)');
    if (!apellido || !nombre) motivos.push('el nombre tiene que venir como "Apellido, Nombre"');
    if (categoria.length > 80 || /^[=+\-@]/.test(categoria)) motivos.push('categoría inválida');
    if (dni && vistos.has(dni)) motivos.push(`DNI repetido en el archivo (fila ${vistos.get(dni)})`);

    if (motivos.length) {
      rechazados.push({ fila: line, motivo: motivos.join('; ') });
      continue;
    }
    vistos.set(dni!, line);
    personas.push({
      fila: line,
      dni: dni!,
      apellido: apellido!,
      nombre: nombre!,
      puesto: categoria || SIN_CATEGORIA,
      sinCategoria: !categoria,
    });
  }
  return { personas, rechazados, procesados };
}
