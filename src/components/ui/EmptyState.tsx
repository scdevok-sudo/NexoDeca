/**
 * components/ui/EmptyState.tsx — Estado vacío, de carga o de error, centrado.
 * Módulo: Setup.
 *
 * Receta Vacio de la demo (§2.9): ícono 32px, título semibold slate-700, descripción slate-500, acción opcional.
 * `tone`: 'empty' (default, ícono de bandeja), 'loading' (spinner) o 'error' (ícono de alerta). Texto breve y humano;
 * `action` es opcional (un Button o Link).
 */

import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2, type LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  description?: string;
  tone?: 'empty' | 'loading' | 'error';
  action?: ReactNode;
  /** Ícono propio para el estado vacío (por defecto, la bandeja). */
  icon?: LucideIcon;
}

export function EmptyState({ title, description, tone = 'empty', action, icon }: Props) {
  const Icon = tone === 'loading' ? Loader2 : tone === 'error' ? AlertCircle : (icon ?? Inbox);
  return (
    <div
      className="flex flex-col items-center px-4 py-10 text-center"
      role={tone === 'error' ? 'alert' : undefined}
    >
      <Icon
        className={
          'mb-3 h-8 w-8 ' +
          (tone === 'error' ? 'text-red-500' : 'text-slate-300') +
          (tone === 'loading' ? ' animate-spin motion-reduce:animate-none' : '')
        }
        aria-hidden="true"
      />
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
