/**
 * components/layout/NavGroupMenu.tsx — Desplegable del nav de escritorio ("Auditorías operativas", "Administración").
 * Módulo: Setup (layout compartido). En mobile esos ítems van en la barra inferior (BottomNav), junto con el resto.
 *
 * Accesibilidad: botón con aria-expanded/aria-haspopup, se cierra con Esc, clic afuera o al navegar.
 * PERMISOS: recibe solo los ítems que el rol puede ver (buildNav); si no hay ninguno, no se renderiza.
 */

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { isPathActive, type NavItem } from '../../routes/navItems';

const TAB =
  'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-300 ';

interface Props {
  label: string;
  Icono: LucideIcon;
  items: NavItem[];
}

export function NavGroupMenu({ label, Icono, items }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const hasActive = items.some((i) => isPathActive(pathname, i.to));

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (items.length === 0) return null;
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={TAB + (hasActive || open ? 'bg-brand-800 text-white' : 'text-brand-100 hover:bg-brand-800/60 hover:text-white')}
      >
        <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
        <ChevronDown
          aria-hidden="true"
          className={'h-3.5 w-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none ' + (open ? 'rotate-180' : '')}
        />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-1 w-72 rounded-lg border border-white/10 bg-brand-900 p-1 shadow-lg"
        >
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                'flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-brand-300 ' +
                (isActive ? 'bg-brand-800 text-white' : 'text-brand-100 hover:bg-brand-800/60 hover:text-white')
              }
            >
              <i.Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
              {i.menuLabel ?? i.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
