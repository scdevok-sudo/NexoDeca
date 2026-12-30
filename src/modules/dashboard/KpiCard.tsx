/**
 * KpiCard.tsx — Tarjeta de indicador: rótulo, ícono según el estado, número grande y una línea de contexto.
 */
import type { LucideIcon } from 'lucide-react';

const TONOS = {
  neutro: { icono: 'text-slate-500', linea: 'text-slate-500' },
  bien: { icono: 'text-emerald-600', linea: 'text-emerald-700' },
  atencion: { icono: 'text-amber-600', linea: 'text-amber-700' },
  critico: { icono: 'text-red-600', linea: 'text-red-700' },
};
export type Tono = keyof typeof TONOS;

interface Props {
  label: string;
  valor: number;
  contexto: string;
  Icono: LucideIcon;
  tono: Tono;
}

export function KpiCard({ label, valor, contexto, Icono, tono }: Props) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="min-h-8 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <Icono className={'h-5 w-5 shrink-0 ' + TONOS[tono].icono} aria-hidden="true" />
      </div>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{valor}</p>
      <p className={'mt-1 text-xs ' + TONOS[tono].linea}>{contexto}</p>
    </div>
  );
}
