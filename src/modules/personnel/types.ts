/**
 * types.ts — Tipos e interfaces del módulo.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * TODO(SETUP): cuando exista database.types.ts, tipar las filas con Database['public']['Tables']['personnel'].
 */

import type { Area } from '../../lib/constants';
import type { UUID, ISODate } from '../../types/common';

/** REGLA DE NEGOCIO: lista cerrada de 4 tipos de contrato (CHECK personnel_tipo_contrato_valido). Opcional. */
export const TIPOS_CONTRATO = ['Obras eléctricas 2026', 'Retrofit', 'Ypf Luz', 'Proyecto NSE05'] as const;
export type TipoContrato = (typeof TIPOS_CONTRATO)[number];

export interface Person {
  id: UUID;
  dni: string;
  nombre: string;
  apellido: string;
  puestoId: UUID;
  /** Nombre del puesto actual (solo para mostrar en tabla). */
  puestoNombre?: string;
  area: Area;
  fechaIngreso: ISODate;
  /** null = sin dato (personal anterior al campo). */
  tipoContrato: TipoContrato | null;
  /** Opcional: solo se usa para recuperar la contraseña por email. */
  email: string | null;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PersonnelFilters {
  dni?: string;
  q?: string; // nombre/apellido
  puestoId?: UUID;
  tipoContrato?: TipoContrato;
  /** Por defecto 'activos' (spec: GET /personnel lista solo activos). */
  estado?: 'activos' | 'inactivos' | 'todos';
  orden?: 'apellido_nombre' | 'fecha_ingreso';
  page: number;
}

export interface PersonInput {
  dni: string;
  nombre: string;
  apellido: string;
  puestoId: UUID;
  area: Area;
  fechaIngreso: ISODate;
  tipoContrato?: TipoContrato | null;
  email?: string | null;
  /** Solo en edición: permite reactivar a alguien desactivado. */
  activo?: boolean;
}

export interface ImportRejection {
  fila: number;
  motivo: string;
}

/** Salida de POST /personnel/import. */
export interface ImportReport {
  procesados: number;
  importados: number;
  rechazados: ImportRejection[];
  puestosCreados: string[];
  /** Importadas sin CATEGORIA en la planilla (quedan con el puesto "Sin categoría"). */
  sinCategoria: number;
}
