/**
 * lib/constants.ts — Constantes compartidas (roles, estados, paginación).
 * Módulo: Setup.
 */

import type { Role } from '../types/common';

export const ROLE_LABELS: Record<Role, string> = {
  gerente: 'Gerente',
  capacitador: 'Capacitador',
  supervisor: 'Supervisor',
  responsable_sht: 'Resp. Seg. e Higiene',
  operario: 'Operario',
};
export const TODOS_LOS_ROLES = Object.keys(ROLE_LABELS) as Role[];
/** Con gente a cargo (reunión 08/12): los que cargan OPS. */
export const ROLES_A_CARGO = TODOS_LOS_ROLES.filter((r) => r !== 'operario');
/** Quién VE las auditorías operativas (frentes, visitas, inspecciones). El Supervisor ve solo las de su frente. */
export const ROLES_AUDITORIAS: Role[] = ['gerente', 'responsable_sht', 'supervisor'];
/** Frentes de trabajo: además lo ve y carga el Capacitador, que es el técnico de SyH (reunión 29/12, 0048). */
export const ROLES_FRENTES: Role[] = [...ROLES_AUDITORIAS, 'capacitador'];
/** Quién CARGA frentes y visitas (reunión 20/11): Dirección y el técnico de SyH. El Supervisor es el observado. */
export const ROLES_CARGA_AUDITORIAS: Role[] = ['gerente', 'responsable_sht'];
export const ROLES_CARGA_FRENTES: Role[] = [...ROLES_CARGA_AUDITORIAS, 'capacitador'];

/** Áreas de la empresa (reunión 29/12). Espejo de los CHECK de 0046 (personal) y 0047 (consultas). */
export const AREAS = ['Dirección', 'Operaciones', 'Seguridad', 'Administración', 'Recursos Humanos', 'Calidad', 'General'] as const;
export type Area = (typeof AREAS)[number];
export const AREA_PERSONA_NUEVA: Area = 'Operaciones';

export const ATTENDANCE_RESULTS = ['aprobado', 'no_aprobado'] as const;
// Estados del enum training_status (0014). El "cierre" que dispara los certificados es de M7: TODO(consultar a Santi).
export const TRAINING_STATUSES = ['activa', 'anulada'] as const;

/** REGLA DE NEGOCIO: paginación del lado del servidor, 25 registros por página (spec §2, §4). */
export const PAGE_SIZE = 25;

/** Días hacia adelante para "próximo a vencer" (spec §8, endpoint GET /compliance/upcoming). */
export const DEFAULT_UPCOMING_DAYS = 15;
