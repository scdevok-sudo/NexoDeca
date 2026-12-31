/**
 * components/layout/AppShell.tsx — Estructura de las pantallas internas (header con nav horizontal + contenido).
 * Módulo: Setup (layout compartido).
 *
 * Responsive: en <768px el menú es la barra inferior fija (BottomNav); desde 768px es la
 * fila de pestañas del Topbar. El footer lleva margen abajo en mobile para que la barra fija no lo tape. PERMISOS: la vista pública /consulta (M7) NO usa este layout.
 */

import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { PieMarca } from '../ui/PieMarca';
import { PageSkeleton } from '../ui/Skeleton';

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <Topbar />
      <main className="mx-auto w-full max-w-[90rem] flex-1 p-4 lg:p-6">
        {/* Mientras baja el código de la pantalla, el menú queda a la vista. */}
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="no-print border-t border-slate-200 bg-white mb-[calc(4.25rem+env(safe-area-inset-bottom))] md:mb-0">
        <div className="mx-auto max-w-[90rem] px-4 py-4 lg:px-6">
          <PieMarca compacto />
        </div>
      </footer>
      <BottomNav />
    </div>
  );
}
