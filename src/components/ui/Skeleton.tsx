/**
 * components/ui/Skeleton.tsx — Esqueletos de carga: bloques grises con pulso y la forma del contenido final.
 * Módulo: Setup.
 *
 * `Skeleton` es el bloque suelto (tamaño por className). El resto son las formas que se repiten: tabla (tarjetas en
 * mobile, igual que Table), tarjetas, gráfico circular y pantalla entera. Cada uno anuncia "Cargando…" al lector de
 * pantalla; los bloques en sí son decorativos. Para vacío y error sigue EmptyState.
 */

import type { ReactNode } from 'react';

/** Mismo marco que las tarjetas de la app. */
const MARCO = 'rounded-lg border border-slate-200 bg-white shadow-card';
/** Anchos distintos para que las filas no parezcan una grilla rígida. */
const ANCHOS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-3/5'];
const veces = (n: number) => Array.from({ length: n }, (_, i) => i);
const ancho = (i: number) => ANCHOS[i % ANCHOS.length];

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={'animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none ' + className} />;
}

function Cargando({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Cargando…</span>
      {children}
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  const grilla = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <Cargando>
      <div className="hidden md:block">
        <div className="grid gap-4 border-b border-slate-200 px-4 py-3" style={grilla}>
          {veces(columns).map((c) => (
            <Skeleton key={c} className="h-3 w-1/2" />
          ))}
        </div>
        {veces(rows).map((f) => (
          <div key={f} className="grid gap-4 border-b border-slate-100 px-4 py-3.5" style={grilla}>
            {veces(columns).map((c) => (
              <Skeleton key={c} className={'h-4 ' + ancho(f + c)} />
            ))}
          </div>
        ))}
      </div>
      <div className="space-y-2 p-1 md:hidden">
        {veces(Math.min(rows, 4)).map((f) => (
          <div key={f} className="space-y-3 rounded-lg border border-slate-200 p-3">
            <Skeleton className={'h-4 ' + ancho(f)} />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    </Cargando>
  );
}

/** Tarjetas apiladas (una por registro) o en grilla si se pasa `className`. */
export function CardsSkeleton({ count = 3, lines = 2, className = 'space-y-3' }: { count?: number; lines?: number; className?: string }) {
  return (
    <Cargando className={className}>
      {veces(count).map((i) => (
        <div key={i} className={MARCO + ' space-y-3 p-4'}>
          <Skeleton className="h-3 w-1/3" />
          {veces(lines).map((l) => (
            <Skeleton key={l} className={'h-4 ' + ancho(i + l)} />
          ))}
        </div>
      ))}
    </Cargando>
  );
}

/** Forma del Donut del Dashboard: el anillo y su leyenda. */
export function DonutSkeleton() {
  return (
    <Cargando className="flex flex-col items-center gap-4 sm:flex-row">
      <div aria-hidden="true" className="h-40 w-40 shrink-0 animate-pulse rounded-full border-[27px] border-slate-200 motion-reduce:animate-none" />
      <div className="w-full min-w-0 space-y-3">
        {veces(3).map((i) => (
          <Skeleton key={i} className={'h-4 ' + ancho(i)} />
        ))}
      </div>
    </Cargando>
  );
}

/** Pantalla entera: título, bajada y una tarjeta con filas. Para cuando todavía no se sabe qué pantalla viene. */
export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className={MARCO + ' p-2'}>
        <TableSkeleton />
      </div>
    </div>
  );
}
