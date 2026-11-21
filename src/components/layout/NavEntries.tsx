/**
 * components/layout/NavEntries.tsx — Render compartido del menú (Sidebar y MobileNav).
 * Módulo: Setup (layout compartido).
 *
 * Los grupos (ej. "Capacitaciones") son un acordeón: expande/colapsa sus hijos indentados y se
 * expande solo cuando la ruta activa es alguno de ellos. Es solo agrupación visual.
 * PERMISOS: el filtrado por rol se hace en buildNav (routes/navItems.ts). Ocultar NO es seguridad.
 */

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { isPathActive, type NavEntry, type NavItem } from '../../routes/navItems';

const BASE =
  'rounded-md px-3 py-2 transition-colors duration-150 active:bg-brand-800 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-300 ';

function linkClass(isActive: boolean) {
  return BASE + 'whitespace-nowrap ' + (isActive ? 'bg-brand-700 font-medium' : 'text-brand-100 hover:bg-brand-800 hover:text-white');
}

interface GroupProps {
  id: string;
  label: string;
  items: NavItem[];
  onNavigate?: () => void;
}

function Group({ id, label, items, onNavigate }: GroupProps) {
  const { pathname } = useLocation();
  const hasActive = items.some((c) => isPathActive(pathname, c.to));
  const [open, setOpen] = useState(hasActive);
  const [prevActive, setPrevActive] = useState(hasActive);

  // Si se navega a una ruta del grupo (link, atrás, etc.), se expande solo.
  // (Se ajusta durante el render, no en un effect: https://react.dev/learn/you-might-not-need-an-effect)
  if (hasActive !== prevActive) {
    setPrevActive(hasActive);
    if (hasActive) setOpen(true);
  }

  const panelId = `nav-group-${id}`;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={
          BASE +
          'flex w-full items-center justify-between text-left ' +
          (hasActive && !open ? 'bg-brand-700 font-medium' : 'text-brand-100 hover:bg-brand-800 hover:text-white')
        }
      >
        <span>{label}</span>
        <ChevronDown
          aria-hidden="true"
          className={'h-4 w-4 transition-transform duration-150 motion-reduce:transition-none ' + (open ? 'rotate-180' : '')}
        />
      </button>
      {open && (
        <div id={panelId} className="ml-3 mt-1 flex flex-col gap-1 border-l border-brand-700 pl-2">
          {items.map((c) => (
            <NavLink key={c.to} to={c.to} onClick={onNavigate} className={({ isActive }) => linkClass(isActive)}>
              {c.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  entries: NavEntry[];
  /** Se llama al navegar (MobileNav cierra el drawer). */
  onNavigate?: () => void;
}

export function NavEntries({ entries, onNavigate }: Props) {
  return (
    <>
      {entries.map((e) =>
        e.kind === 'group' ? (
          <Group key={e.id} id={e.id} label={e.label} items={e.children} onNavigate={onNavigate} />
        ) : (
          <NavLink key={e.item.to} to={e.item.to} onClick={onNavigate} className={({ isActive }) => linkClass(isActive)}>
            {e.item.label}
          </NavLink>
        ),
      )}
    </>
  );
}
