/**
 * components/layout/BottomNav.tsx — Nav inferior en mobile (<768px), calcado del patrón de la demo.
 * Módulo: Setup (layout compartido).
 *
 * Barra fija abajo, fondo blanco, borde superior, respeta el notch de iOS (safe-area-inset-bottom). La fila se desplaza
 * en horizontal sin barra visible. Cada pestaña: ícono de 20px arriba + etiqueta de 11px abajo, mín. 84px de ancho.
 * Activa: brand-700 + negrita; inactiva: slate-500; sin fondo ni indicador.
 * Reemplaza al drawer con hamburguesa: con 14 pestañas la barra con scroll quedó definida con el cliente.
 * PERMISOS: usa el mismo buildNav() filtrado por rol que el nav de escritorio. Ocultar un ítem NO es seguridad.
 */

import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';
import { buildNav } from '../../routes/navItems';

/** Pestañas con etiqueta más larga que el ancho base (5.25rem): si no, quedan pegadas a la vecina. */
const ANCHO_MIN: Record<string, string> = {
  '/trainers': 'min-w-[6rem]',
  '/certificate-signature': 'min-w-[7rem]',
};
const ANCHO_BASE = 'min-w-[5.25rem]';

export function BottomNav() {
  const { user } = useAuth();
  const items = buildNav(user?.rol);
  const { pathname } = useLocation();
  const rowRef = useRef<HTMLDivElement>(null);

  // La pestaña activa queda a la vista cuando la fila tiene scroll (solo horizontal, no mueve la página).
  useEffect(() => {
    const active = rowRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [pathname]);

  return (
    <nav
      aria-label="Principal"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div ref={rowRef} className="flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            className={({ isActive }) =>
              (ANCHO_MIN[i.to] ?? ANCHO_BASE) + ' flex flex-1 shrink-0 flex-col items-center justify-center gap-0.5 px-1.5 py-2.5 text-[11px] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ' +
              (isActive ? 'font-bold text-brand-700' : 'font-medium text-slate-500')
            }
          >
            <i.Icono className="h-5 w-5" aria-hidden="true" />
            <span className="whitespace-nowrap">{i.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
