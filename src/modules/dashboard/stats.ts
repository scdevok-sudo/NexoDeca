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

/** Por mes (AAAA-MM), en orden cronológico. */
export function porMes(ops: Op[]): Conteo[] {
  return ranking(ops, (o) => [o.fecha.slice(0, 7), o.fecha.slice(0, 7)]).sort((a, b) => a.nombre.localeCompare(b.nombre));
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
