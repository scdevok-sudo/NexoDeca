/**
 * routes/useNavItems.ts — Ítems del menú para la sesión actual.
 * REGLA DE NEGOCIO: "Mis cursos" solo aparece si la persona tiene asignaciones (los boletines son cursos de
 * acceso libre, así que cualquier rol puede llegar a tener uno). El Operario lo ve siempre.
 * PERMISOS: my_courses devuelve solo lo de la sesión (0037). Ocultar el ítem no es seguridad.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { myCourses } from '../modules/courses/api';
import { buildNav, type NavItem } from './navItems';

export function useNavItems(): NavItem[] {
  const { user } = useAuth();
  const cursos = useQuery({ queryKey: ['my-courses'], queryFn: myCourses, enabled: !!user && user.rol !== 'operario' });
  return buildNav(user?.rol, (cursos.data?.length ?? 0) > 0);
}
