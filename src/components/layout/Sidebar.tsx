/**
 * components/layout/Sidebar.tsx — Menú de navegación según rol (desktop/tablet).
 * Módulo: Setup (layout compartido).
 *
 * Solo se muestra desde 768px: en mobile el menú vive en MobileNav.tsx (drawer con hamburguesa).
 * PERMISOS: se muestran solo los ítems que el rol puede ver (routes/navItems.ts).
 * Ocultar un ítem NO es seguridad: lo real está en RLS / Edge Functions.
 */

import { useAuth } from '../../auth/useAuth';
import { buildNav } from '../../routes/navItems';
import { NavEntries } from './NavEntries';
import logoBlanco from '../../assets/logo-deca-blanco.png';

export function Sidebar() {
  const { user } = useAuth();
  const entries = buildNav(user?.rol);

  return (
    <nav className="hidden bg-brand-900 p-4 text-sm text-white md:flex md:w-56 md:flex-col md:gap-1">
      <div className="px-2 pb-4">
        <img src={logoBlanco} alt="Deca Electromecánica" className="h-auto w-full" />
        <span className="mt-2 block text-xs font-medium tracking-wide text-brand-200">SGI · Capacitaciones</span>
      </div>
      <NavEntries entries={entries} />
    </nav>
  );
}
