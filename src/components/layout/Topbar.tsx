/**
 * components/layout/Topbar.tsx — Header: franja brand-900 con logo, usuario y salir; debajo, nav horizontal (md+).
 * Módulo: Setup / M1 (cierre de sesión). Mismo patrón que la demo (Layout.jsx).
 *
 * PERMISOS: se muestran solo los ítems que el rol puede ver (routes/navItems.ts). Ocultar NO es seguridad.
 */

import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '../../lib/constants';
import { useAuth } from '../../auth/useAuth';
import { BookOpen, ClipboardCheck, Settings, Truck, Users } from 'lucide-react';
import type { NavItem } from '../../routes/navItems';
import { useNavItems } from '../../routes/useNavItems';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { NavGroupMenu } from './NavGroupMenu';
import logoBlanco from '../../assets/logo-deca-blanco.png';

export function Topbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const items = useNavItems();
  const mainItems = items.filter((i) => !i.grupo);
  const grupo = (g: NavItem['grupo']) => items.filter((i) => i.grupo === g);
  const handleSignOut = () => {
    setBusy(true);
    void signOut()
      .catch(() => undefined)
      .finally(() => {
        setBusy(false);
        // Salir a propósito no recuerda la pantalla: el próximo ingreso va al inicio de su rol.
        // (Un link directo sin sesión, como el QR de un curso, sí se respeta: lo maneja RequireRole.)
        navigate('/login', { replace: true });
      });
  };
  return (
    <header className="no-print sticky top-0 z-30 bg-brand-900 text-sm text-white">
      <div className="mx-auto max-w-[90rem] px-4 lg:px-6">
        <div className="flex h-14 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logoBlanco} alt="Deca Electromecánica" className="h-7 w-auto shrink-0" />
            <span className="hidden min-w-0 truncate border-l border-white/20 pl-3 leading-tight sm:block">
              <span className="block truncate text-sm font-semibold">SGI</span>
              <span className="block truncate text-[11px] text-brand-300">Formación y Seguridad</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {user?.isDeveloperMode && (
              <span className="rounded-full border border-amber-300/60 bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                Modo desarrollador
              </span>
            )}
            <Link
              to="/cambiar-password"
              title="Cambiar mi contraseña"
              aria-label="Cambiar mi contraseña"
              className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-brand-300"
            >
              <span className="hidden min-w-0 text-right leading-tight sm:block">
                <span className="block truncate text-xs font-semibold">{user?.nombre}</span>
                <span className="block text-[11px] text-brand-300">{user && ROLE_LABELS[user.rol]}</span>
              </span>
              <Avatar nombre={user?.nombre ?? '?'} />
            </Link>
            <Button
              variant="secondary"
              className="border-white/20! bg-transparent! text-white! hover:bg-brand-800! active:bg-brand-700!"
              onClick={handleSignOut}
              loading={busy}
            >
              Salir
            </Button>
          </div>
        </div>

        {/* Nav de escritorio/tablet: si los ítems no entran en una fila, pasan a la siguiente (no se esconden). */}
        <nav aria-label="Principal" className="hidden flex-wrap items-center gap-0.5 pb-2 md:flex">
          {mainItems.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              className={({ isActive }) =>
                'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-300 ' +
                (isActive ? 'bg-brand-800 text-white' : 'text-brand-100 hover:bg-brand-800/60 hover:text-white')
              }
            >
              <i.Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
              {i.label}
            </NavLink>
          ))}
          {/* Siempre contra el borde derecho: así el menú (alineado a la derecha) no se sale de la pantalla. */}
          <div className="ml-auto flex">
            <NavGroupMenu label="Personal" Icono={Users} items={grupo('personal')} />
            <NavGroupMenu label="Equipos" Icono={Truck} items={grupo('equipos')} />
            <NavGroupMenu label="Formación" Icono={BookOpen} items={grupo('formacion')} />
            <NavGroupMenu label="Auditorías operativas" Icono={ClipboardCheck} items={grupo('auditorias-operativas')} />
            <NavGroupMenu label="Administración" Icono={Settings} items={grupo('administracion')} />
          </div>
        </nav>
      </div>
    </header>
  );
}
