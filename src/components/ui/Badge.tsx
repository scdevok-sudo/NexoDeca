/**
 * components/ui/Badge.tsx — Etiqueta de estado (activo/inactivo, obligatorio/electivo, vencida…).
 * Módulo: Setup.
 *
 * Mismo tratamiento que los "tonos" de la demo: fondo suave + anillo + punto de color
 * (la identidad nunca depende solo del color). success = al día, warning = por vencer, danger = vencido.
 */

import type { ReactNode } from 'react';

interface Props {
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}

const TONES: Record<NonNullable<Props['tone']>, { chip: string; dot: string }> = {
  neutral: { chip: 'bg-slate-50 text-slate-600 ring-slate-500/20', dot: 'bg-slate-400' },
  success: { chip: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', dot: 'bg-emerald-500' },
  warning: { chip: 'bg-amber-50 text-amber-800 ring-amber-600/20', dot: 'bg-amber-500' },
  danger: { chip: 'bg-red-50 text-red-700 ring-red-600/20', dot: 'bg-red-500' },
};

export function Badge({ tone = 'neutral', children }: Props) {
  const t = TONES[tone];
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ' +
        t.chip
      }
    >
      <span aria-hidden="true" className={'h-1.5 w-1.5 rounded-full ' + t.dot} />
      {children}
    </span>
  );
}
