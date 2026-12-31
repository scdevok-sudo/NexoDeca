/**
 * routes/navItems.ts — Ítems del menú (barra horizontal en desktop, drawer plano en mobile) según rol.
 * Módulo: Setup / M1.
 *
 * Orden fijo acordado con el cliente (igual que la demo). Los ítems `fase2: true` son placeholders sin datos.
 * Los de Fase 2 no tienen datos ni Supabase: son solo estructura para que se vea el sistema completo.
 * PERMISOS: el menú se arma según el rol, pero ocultar un ítem NO es seguridad (RLS / Edge Functions).
 */

import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Calendar,
  Eye,
  FileBarChart,
  FileSignature,
  FileText,
  GraduationCap,
  HardHat,
  History,
  Laptop,
  LayoutDashboard,
  MessageCircle,
  MonitorPlay,
  ShieldCheck,
  Truck,
  UserCheck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ROLES_AUDITORIAS, ROLES_A_CARGO, ROLES_FRENTES, TODOS_LOS_ROLES } from '../lib/constants';
import type { Role } from '../types/common';

export interface NavItem {
  label: string;
  /** Nombre completo para el desplegable de escritorio, cuando `label` es la versión corta de la barra mobile. */
  menuLabel?: string;
  to: string;
  Icono: LucideIcon;
  roles: Role[];
  /** Solo se muestra si la persona tiene algo para hacer ahí (hoy: "Mis cursos" con asignaciones). El Operario lo ve siempre. */
  soloConDatos?: boolean;
  /** Placeholder "Disponible en la Fase 2" (sin datos). */
  fase2?: boolean;
  /** En el nav de escritorio va dentro de un desplegable (en la barra mobile queda en la lista plana). */
  grupo?: 'personal' | 'equipos' | 'formacion' | 'auditorias-operativas' | 'administracion';
}

const AMBOS: Role[] = ['gerente', 'capacitador'];
const GERENTE: Role[] = ['gerente'];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', Icono: LayoutDashboard, roles: ['gerente', 'responsable_sht'] },
  { label: 'Personal', menuLabel: 'Nómina de personal', to: '/personnel', Icono: Users, roles: AMBOS, grupo: 'personal' },
  { label: 'Puestos', to: '/positions', Icono: Briefcase, roles: AMBOS, grupo: 'personal' },
  { label: 'Equipos', menuLabel: 'Vehículos, máquinas y herramientas', to: '/equipos', Icono: Truck, roles: GERENTE, fase2: true, grupo: 'equipos' },
  { label: 'Inspecciones', menuLabel: 'Inspecciones de seguridad', to: '/inspecciones', Icono: ShieldCheck, roles: ROLES_AUDITORIAS, fase2: true, grupo: 'equipos' },
  { label: 'Plan anual', to: '/plan', Icono: Calendar, roles: AMBOS, grupo: 'formacion' },
  { label: 'Formación', menuLabel: 'Formación dictada', to: '/trainings', Icono: BookOpen, roles: AMBOS, grupo: 'formacion' },
  { label: 'Vencimientos', to: '/compliance', Icono: AlertTriangle, roles: AMBOS, grupo: 'formacion' },
  { label: 'Reporte mensual', menuLabel: 'Reporte mensual para YPF', to: '/reports', Icono: FileBarChart, roles: AMBOS, grupo: 'formacion' },
  { label: 'Cursos', menuLabel: 'Cursos online', to: '/cursos', Icono: Laptop, roles: ['gerente', 'capacitador', 'responsable_sht'], grupo: 'formacion' },
  { label: 'OPS', to: '/ops', Icono: Eye, roles: ROLES_A_CARGO, grupo: 'auditorias-operativas' },
  { label: 'Frentes', menuLabel: 'Auditorías de frentes de trabajo', to: '/auditorias/frentes', Icono: HardHat, roles: ROLES_FRENTES, grupo: 'auditorias-operativas' },
  { label: 'Visitas', menuLabel: 'Visitas gerenciales', to: '/auditorias/visitas', Icono: UserCheck, roles: ROLES_AUDITORIAS, grupo: 'auditorias-operativas' },
  { label: 'Mis cursos', to: '/mis-cursos', Icono: MonitorPlay, roles: TODOS_LOS_ROLES, soloConDatos: true },
  { label: 'Procedimientos', to: '/procedimientos', Icono: FileText, roles: TODOS_LOS_ROLES },
  { label: 'Consultas', to: '/comunicaciones', Icono: MessageCircle, roles: TODOS_LOS_ROLES },
  { label: 'Historial', to: '/historial', Icono: History, roles: GERENTE, fase2: true },
  // Para el resto de los roles se entra por el avatar (Topbar).
  { label: 'Mi perfil', to: '/perfil', Icono: UserRound, roles: GERENTE, grupo: 'administracion' },
  { label: 'Capacitadores', to: '/trainers', Icono: GraduationCap, roles: GERENTE, grupo: 'administracion' },
  { label: 'Firma certificados', to: '/certificate-signature', Icono: FileSignature, roles: GERENTE, grupo: 'administracion' },
];

/** Ítems que el rol puede ver, en el orden del menú. */
export function buildNav(rol: Role | undefined, tieneCursos = true): NavItem[] {
  // Los boletines son cursos de acceso libre: cualquier rol puede tener asignaciones, así que el ítem no se saca de ninguno.
  return rol ? NAV_ITEMS.filter((i) => i.roles.includes(rol) && (!i.soloConDatos || rol === 'operario' || tieneCursos)) : [];
}

/** ¿La ruta actual es `to` o cuelga de `to`? */
export function isPathActive(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(to + '/');
}
