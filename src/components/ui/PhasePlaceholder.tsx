/**
 * components/ui/PhasePlaceholder.tsx — Página de relleno para módulos de Fase 2 (sin datos ni Supabase).
 * Módulo: Setup. Solo presentacional.
 */

import type { LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  icon: LucideIcon;
  /** Línea corta de qué va a hacer el módulo. */
  description: string;
  heading?: string;
}

export function PhasePlaceholder({ title, icon: Icon, description, heading = 'Esta sección se habilita en la Fase 2' }: Props) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
      <section className="rounded-lg border border-slate-200 bg-white px-4 py-14 text-center shadow-card">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="text-base font-semibold text-slate-900">{heading}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{description}</p>
      </section>
    </div>
  );
}
