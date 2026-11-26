/**
 * components/ui/FilterChip.tsx — Chip de filtro (activo brand-800 / inactivo blanco). Una sola definición (demo §4.1).
 * Módulo: Setup.
 *
 * variante 'rect' (default): rounded-md px-2.5 py-1 · 'pill': rounded-full px-3 py-1.5.
 * En celular el alto es táctil (44px); desde sm vuelve al compacto.
 * Para un grupo con etiqueta usar <FilterChipGroup label="…"> + varios <FilterChip>.
 */

import type { ReactNode } from 'react';
import { FOCUS_RING } from './styles';

interface ChipProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  variante?: 'rect' | 'pill';
  disabled?: boolean;
}

export function FilterChip({ active, onClick, children, variante = 'rect', disabled }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'inline-flex min-h-11 items-center border text-xs transition-colors duration-150 motion-reduce:transition-none sm:min-h-0 ' +
        'disabled:cursor-not-allowed disabled:opacity-50 ' +
        (variante === 'pill' ? 'rounded-full px-3 py-1.5 font-medium ' : 'rounded-md px-2.5 py-1 font-semibold ') +
        (active
          ? 'border-brand-800 bg-brand-800 text-white '
          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 ') +
        FOCUS_RING
      }
    >
      {children}
    </button>
  );
}

interface GroupProps {
  label: string;
  children: ReactNode;
}

export function FilterChipGroup({ label, children }: GroupProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500">{label}:</span>
      {children}
    </div>
  );
}
