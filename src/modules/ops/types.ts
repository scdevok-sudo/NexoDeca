/**
 * types.ts — Tipos del módulo OPS (F8). Los nombres siguen las columnas de la tabla ops (0033).
 */
import type { ISODate, UUID } from '../../types/common';

export type OpTipo = 'positiva' | 'negativa';
export type OpEstado = 'abierta' | 'en_seguimiento' | 'cerrada';

export const ESTADO_LABELS: Record<OpEstado, string> = {
  abierta: 'Abierta',
  en_seguimiento: 'En seguimiento',
  cerrada: 'Cerrada',
};

export interface Op {
  id: UUID;
  numero: number;
  fecha: ISODate;
  tipo: OpTipo;
  estado: OpEstado;
  autor_id: UUID;
  autor_nombre: string;
  observado_id: UUID;
  observado_nombre: string;
  supervisor_nombre: string | null;
  responsable_id: UUID | null;
  responsable_nombre: string | null;
  obra: string;
  tarea: string;
  observacion: string;
  accion_inmediata: string | null;
  accion_correctiva: string | null;
  medida_preventiva: string | null;
  plazo: ISODate | null;
  firmado_at: string | null;
  /** Derivada a RRHH por apercibimiento (0042). Se marca una vez. */
  derivada_rrhh_at: string | null;
  anulada_at: string | null;
  anulada_motivo: string | null;
  op_selected_behaviors: { op_behaviors: { id: UUID; nombre: string; op_behavior_groups: { nombre: string } | null } | null }[];
}

export interface OpFilters {
  /** AAAA-MM */
  mes?: string;
  /** Rango de fechas (dashboard). */
  desde?: ISODate;
  hasta?: ISODate;
  tipo?: OpTipo;
  estado?: OpEstado;
  observadoId?: UUID;
}

export interface BehaviorGroup {
  id: UUID;
  nombre: string;
  op_behaviors: { id: UUID; nombre: string; orden: number; activo: boolean }[];
}
