/**
 * routes/navItems.ts — Ítems del menú lateral según rol.
 * Módulo: Setup / M1.
 *
 * PERMISOS: el menú se arma según el rol, pero ocultar un ítem NO es seguridad.
 * Los ítems con `group` se muestran agrupados (acordeón) en Sidebar/MobileNav: es solo
 * agrupación visual, los roles de cada ítem no cambian.
 */

import type { Role } from '../types/common';

export interface NavItem {
  label: string;
  to: string;
  roles: Role[];
  /** Si está, el ítem se muestra dentro de ese grupo del menú. */
  group?: 'capacitaciones';
}

/** Entrada del menú ya armada para un rol: ítem suelto o grupo (acordeón) con hijos. */
export type NavEntry =
  | { kind: 'item'; item: NavItem }
  | { kind: 'group'; id: NonNullable<NavItem['group']>; label: string; children: NavItem[] };

const GROUP_LABELS: Record<NonNullable<NavItem['group']>, string> = {
  capacitaciones: 'Capacitaciones',
};

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dictado', to: '/trainings', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Personal', to: '/personnel', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Puestos', to: '/positions', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Temas', to: '/topics', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Plan anual', to: '/plan', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Vencimientos', to: '/compliance', roles: ['gerente', 'capacitador'], group: 'capacitaciones' },
  { label: 'Capacitadores', to: '/trainers', roles: ['gerente'] },
  { label: 'Firma certificados', to: '/certificate-signature', roles: ['gerente'] },
  { label: 'Reporte YPF', to: '/reports', roles: ['gerente', 'capacitador'] },
];

/** ¿La ruta actual es `to` o cuelga de `to`? */
export function isPathActive(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(to + '/');
}

/** Arma el menú para un rol: filtra por permiso y agrupa los ítems con `group`. */
export function buildNav(rol: Role | undefined): NavEntry[] {
  const entries: NavEntry[] = [];
  for (const item of NAV_ITEMS) {
    if (!rol || !item.roles.includes(rol)) continue;
    if (!item.group) {
      entries.push({ kind: 'item', item });
      continue;
    }
    const existing = entries.find((e) => e.kind === 'group' && e.id === item.group);
    if (existing && existing.kind === 'group') existing.children.push(item);
    else entries.push({ kind: 'group', id: item.group, label: GROUP_LABELS[item.group], children: [item] });
  }
  return entries;
}
