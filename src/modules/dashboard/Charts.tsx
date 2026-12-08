/**
 * Charts.tsx — Barras horizontales en HTML/CSS (sin librería de gráficos).
 * Color: azul = positivas, rojo = negativas (par validado para daltonismo); un solo tono cuando no hay series.
 * Cada barra lleva su número al lado: la identidad y el valor no dependen solo del color.
 */
import type { ReactNode } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';

export function ChartCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <h2 className="font-medium text-slate-900">{title}</h2>
      {note && <p className="text-xs text-slate-500">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const SERIES = [
  { label: 'Positivas', className: 'bg-[#2563eb]' },
  { label: 'Negativas', className: 'bg-[#dc2626]' },
];

interface Row {
  nombre: string;
  /** Un valor = una sola serie; dos = [positivas, negativas]. */
  valores: number[];
}

export function Bars({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return <EmptyState title="Sin datos en el período" />;
  const max = Math.max(1, ...rows.map((r) => r.valores.reduce((a, b) => a + b, 0)));
  const dos = rows[0].valores.length === 2;
  return (
    <div className="space-y-2">
      {dos && (
        <ul className="flex gap-4 text-xs text-slate-600">
          {SERIES.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={'h-2.5 w-2.5 rounded-sm ' + s.className} />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <ul className="space-y-2">
        {rows.map((r) => {
          const suma = r.valores.reduce((a, b) => a + b, 0);
          const detalle = dos ? `${r.valores[0]} positivas, ${r.valores[1]} negativas` : String(suma);
          return (
            <li key={r.nombre} className="text-sm" title={`${r.nombre}: ${detalle}`}>
              <div className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-slate-700">{r.nombre}</span>
                <span className="shrink-0 font-mono tabular-nums text-slate-900">
                  {dos ? `${r.valores[0]} + / ${r.valores[1]} −` : suma}
                </span>
              </div>
              <div aria-hidden="true" className="mt-1 flex h-2 gap-0.5">
                {r.valores.map((v, i) =>
                  v > 0 ? (
                    <span
                      key={i}
                      className={'rounded-r ' + (dos ? SERIES[i].className : 'bg-brand-600')}
                      style={{ width: `${(v / max) * 100}%` }}
                    />
                  ) : null,
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
