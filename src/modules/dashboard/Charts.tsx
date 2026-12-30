/**
 * Charts.tsx — Barras y columnas del Dashboard en HTML/CSS (sin librería de gráficos).
 * Cada barra muestra su número y tiene tooltip con el detalle: nada depende solo del color.
 */
import type { ReactNode } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { COLOR } from './colors';
import type { Conteo } from './stats';

export function ChartCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-card">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {note && <p className="text-xs text-slate-500">{note}</p>}
      </header>
      <div className="flex flex-1 flex-col justify-center p-4">{children}</div>
    </section>
  );
}

/** Leyenda de positivas y negativas: se pone una sola vez por sección. */
export function LeyendaTipo() {
  return (
    <ul className="flex gap-4 text-xs text-slate-600">
      {[
        ['Positivas', COLOR.verde],
        ['Negativas', COLOR.rojo],
      ].map(([nombre, color]) => (
        <li key={nombre} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
          {nombre}
        </li>
      ))}
    </ul>
  );
}

const detalle = (c: Conteo) => `${c.nombre}: ${c.positivas} positivas, ${c.negativas} negativas`;

/** Ranking con barras apiladas (positivas + negativas), todas a la escala del mayor de la lista completa. */
export function RankingBars({ rows, max }: { rows: Conteo[]; max: number }) {
  if (rows.length === 0) return <EmptyState title="Sin datos en el período" />;
  return (
    <ul className="space-y-1">
      {rows.map((r) => (
        <li key={r.nombre} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3 rounded py-1 text-sm hover:bg-slate-50" title={detalle(r)}>
          <span className="truncate text-slate-700">{r.nombre}</span>
          {/* El margen derecho deja lugar al número cuando la barra llega al máximo. */}
          <span className="flex items-center pr-14">
            <span className="flex h-3.5 gap-0.5 overflow-hidden rounded-r" style={{ width: `${((r.positivas + r.negativas) / max) * 100}%` }}>
              {r.positivas > 0 && <span style={{ flexGrow: r.positivas, backgroundColor: COLOR.verde }} />}
              {r.negativas > 0 && <span style={{ flexGrow: r.negativas, backgroundColor: COLOR.rojo }} />}
            </span>
            <span className="ml-2 shrink-0 whitespace-nowrap font-mono text-xs tabular-nums text-slate-900">
              {[r.positivas > 0 && `+${r.positivas}`, r.negativas > 0 && `−${r.negativas}`].filter(Boolean).join(' ')}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Ranking por magnitud: un solo color neutro. */
export function Bars({ rows }: { rows: { nombre: string; total: number }[] }) {
  if (rows.length === 0) return <EmptyState title="Sin datos en el período" />;
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.nombre} className="rounded text-sm hover:bg-slate-50" title={`${r.nombre}: ${r.total}`}>
          <span className="block truncate text-slate-700">{r.nombre}</span>
          <span className="mt-0.5 flex items-center pr-10">
            <span className="h-2.5 rounded-r" style={{ width: `${(r.total / max) * 100}%`, backgroundColor: COLOR.azul }} />
            <span className="ml-2 font-mono text-xs tabular-nums text-slate-900">{r.total}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Columnas agrupadas positivas / negativas por mes. */
export function MonthColumns({ rows }: { rows: Conteo[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.positivas, r.negativas]));
  return (
    <div className="grid grid-cols-6 gap-2">
      {rows.map((r) => (
        <div key={r.nombre} className="rounded hover:bg-slate-50" title={detalle(r)}>
          <div className="flex h-36 items-end justify-center gap-0.5 border-b border-slate-200">
            {[
              [r.positivas, COLOR.verde],
              [r.negativas, COLOR.rojo],
            ].map(([valor, color]) => (
              <div key={color} className="flex h-full w-5 flex-col items-center justify-end sm:w-7">
                {Number(valor) > 0 && (
                  <>
                    <span className="mb-1 font-mono text-xs tabular-nums text-slate-900">{valor}</span>
                    <span className="w-full rounded-t" style={{ height: `${(Number(valor) / max) * 82}%`, backgroundColor: String(color) }} />
                  </>
                )}
              </div>
            ))}
          </div>
          <p className="pt-1 text-center text-xs text-slate-500">{r.nombre}</p>
        </div>
      ))}
    </div>
  );
}
