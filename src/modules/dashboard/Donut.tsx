/**
 * Donut.tsx — Gráfico circular en SVG (sin librería).
 * La leyenda lleva el número y el porcentaje de cada porción: nada depende solo del color.
 */
import { EmptyState } from '../../components/ui/EmptyState';

export interface Porcion {
  nombre: string;
  valor: number;
  color: string;
}

/** Separación entre porciones, sobre una circunferencia de 100 (≈2px al tamaño en que se dibuja). */
const SEPARACION = 0.6;

export function Donut({ porciones, unidad }: { porciones: Porcion[]; unidad: string }) {
  const total = porciones.reduce((suma, p) => suma + p.valor, 0);
  if (total === 0) return <EmptyState title="Sin datos en el período" />;
  const visibles = porciones.filter((p) => p.valor > 0);
  const porcentaje = (v: number) => Math.round((v / total) * 100) + '%';

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 100 100" className="h-40 w-40 shrink-0" role="img" aria-label={`Total: ${total} ${unidad}`}>
        {visibles.map((p, i) => {
          const largo = (p.valor / total) * 100;
          const inicio = (visibles.slice(0, i).reduce((s, x) => s + x.valor, 0) / total) * 100;
          const trazo = Math.max(0.2, largo - (visibles.length > 1 ? SEPARACION : 0));
          return (
            <circle
              key={p.nombre}
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke={p.color}
              strokeWidth="17"
              pathLength={100}
              strokeDasharray={`${trazo} ${100 - trazo}`}
              strokeDashoffset={-inicio}
              transform="rotate(-90 50 50)"
            >
              <title>{`${p.nombre}: ${p.valor} (${porcentaje(p.valor)})`}</title>
            </circle>
          );
        })}
        <text x="50" y="53" textAnchor="middle" className="fill-slate-900 text-[15px] font-semibold">
          {total}
        </text>
        <text x="50" y="64" textAnchor="middle" className="fill-slate-500 text-[7px]">
          {unidad}
        </text>
      </svg>
      <ul className="w-full min-w-0 space-y-1.5 text-sm">
        {porciones.map((p) => (
          <li key={p.nombre} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
            <span className="min-w-0 flex-1 text-slate-700">{p.nombre}</span>
            <span className="shrink-0 font-mono tabular-nums text-slate-900">
              {p.valor} · {porcentaje(p.valor)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
