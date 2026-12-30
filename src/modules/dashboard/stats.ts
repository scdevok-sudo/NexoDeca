/**
 * stats.ts — Agregaciones del dashboard (F9) sobre las OPS del período. Funciones puras.
 * REGLA DE NEGOCIO: las OPS anuladas no cuentan.
 */
import type { Op } from '../ops/types';

export interface Conteo {
  nombre: string;
  positivas: number;
  negativas: number;
}

const total = (c: Conteo) => c.positivas + c.negativas;

/** Cuenta positivas y negativas por la clave que devuelva `de`, de mayor a menor. */
export function ranking(ops: Op[], de: (op: Op) => [id: string, nombre: string]): Conteo[] {
  const map = new Map<string, Conteo>();
  for (const op of ops) {
    const [id, nombre] = de(op);
    const c = map.get(id) ?? { nombre, positivas: 0, negativas: 0 };
    if (op.tipo === 'positiva') c.positivas++;
    else c.negativas++;
    map.set(id, c);
  }
  return [...map.values()].sort((a, b) => total(b) - total(a) || a.nombre.localeCompare(b.nombre));
}

/** Desvíos (conductas marcadas en OPS negativas) por mes, las más repetidas primero. */
export function desvios(ops: Op[]) {
  const meses = new Set<string>();
  const map = new Map<string, { nombre: string; total: number; porMes: Record<string, number> }>();
  for (const op of ops) {
    if (op.tipo !== 'negativa') continue;
    const mes = op.fecha.slice(0, 7);
    meses.add(mes);
    for (const { op_behaviors: b } of op.op_selected_behaviors) {
      if (!b) continue;
      const fila = map.get(b.id) ?? { nombre: b.nombre, total: 0, porMes: {} };
      fila.total++;
      fila.porMes[mes] = (fila.porMes[mes] ?? 0) + 1;
      map.set(b.id, fila);
    }
  }
  return {
    meses: [...meses].sort(),
    filas: [...map.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre)),
  };
}

export interface Frecuencia {
  nombre: string;
  total: number;
}

/**
 * Desvíos predominantes de TODO el período filtrado (no mes a mes): las conductas marcadas en OPS negativas,
 * y las categorías (grupos de conductas) a las que pertenecen, de la más repetida a la menos.
 */
export function desviosPeriodo(ops: Op[]): { conductas: Frecuencia[]; categorias: Frecuencia[] } {
  const conductas = new Map<string, Frecuencia>();
  const categorias = new Map<string, Frecuencia>();
  for (const op of ops) {
    if (op.tipo !== 'negativa') continue;
    for (const { op_behaviors: b } of op.op_selected_behaviors) {
      if (!b) continue;
      const c = conductas.get(b.id) ?? { nombre: b.nombre, total: 0 };
      c.total++;
      conductas.set(b.id, c);
      const g = b.op_behavior_groups?.nombre ?? 'Sin categoría';
      const cat = categorias.get(g) ?? { nombre: g, total: 0 };
      cat.total++;
      categorias.set(g, cat);
    }
  }
  const orden = (a: Frecuencia, b: Frecuencia) => b.total - a.total || a.nombre.localeCompare(b.nombre);
  return { conductas: [...conductas.values()].sort(orden), categorias: [...categorias.values()].sort(orden) };
}

/** Positivas y negativas de los `n` meses que terminan en `hasta` (AAAA-MM-DD), con los meses vacíos en cero. */
export function ultimosMeses(ops: Op[], hasta: string, n = 6): Conteo[] {
  const [anio, mes] = hasta.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(anio, mes - n + i, 1));
    const clave = d.toISOString().slice(0, 7);
    const delMes = ops.filter((o) => o.fecha.startsWith(clave));
    return {
      nombre: clave.slice(5) + '/' + clave.slice(2, 4),
      positivas: delMes.filter((o) => o.tipo === 'positiva').length,
      negativas: delMes.filter((o) => o.tipo === 'negativa').length,
    };
  });
}
