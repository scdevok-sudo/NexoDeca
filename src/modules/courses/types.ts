/** types.ts — Cursos online (F13). Formas que devuelven las funciones de 0037. */

export type EstadoAsignacion = 'pendiente' | 'vencido' | 'sin_intentos' | 'aprobado';

export interface MyCourse {
  assignment_id: string;
  course_id: string;
  titulo: string;
  descripcion: string | null;
  categoria: string | null;
  duracion_horas: number;
  puntaje_minimo: number;
  intentos_max: number;
  intentos: number;
  puntaje: number | null;
  estado: EstadoAsignacion;
  fecha_limite: string | null;
  aprobado_el: string | null;
  vence_el: string | null;
  material_url: string | null;
  material_path: string | null;
  material_nombre: string | null;
  material_leido: boolean;
  /** false = se archivó la versión; solo queda el certificado. */
  disponible: boolean;
}

export interface ExamQuestion {
  id: string;
  orden: number;
  enunciado: string;
  opciones: string[];
}

export interface ExamResult {
  puntaje: number;
  aprobado: boolean;
  intentos_restantes: number;
}

export interface Course {
  id: string;
  titulo: string;
  descripcion: string | null;
  categoria: string | null;
  topic_id: string;
  duracion_horas: number;
  puntaje_minimo: number;
  intentos_max: number;
  autoasignable: boolean;
  estado: 'borrador' | 'publicado' | 'archivado';
  nota_revision: string | null;
  version: number;
  material_url: string | null;
  material_path: string | null;
  material_nombre: string | null;
  training_topics: {
    nombre: string;
    tipo: string;
    periodicidad_meses: number | null;
    training_topic_positions: { position_id: string }[];
  } | null;
}

/** Tipo de capacitación (tabla training_types, 0044): la lista se amplía en la base, no acá. */
export interface TrainingType {
  codigo: string;
  nombre: string;
  obligatorio: boolean;
  activo: boolean;
}

/** Una fila del Historial de cursos (course_history, 0044). */
export interface CourseHistoryRow {
  topic_id: string;
  nombre: string;
  tipo: string;
  activo: boolean;
  puestos: number;
  presenciales: number;
  online: number;
  participantes: number;
  ultima_fecha: string | null;
  course_id: string | null;
}

export interface CoursePerson {
  person_id: string;
  nombre: string;
  dni: string;
  puesto: string | null;
  tiene_acceso: boolean;
  estado: EstadoAsignacion | null;
  intentos: number | null;
  puntaje: number | null;
}

export interface BoardRow {
  person_id: string;
  nombre: string;
  dni: string;
  course_id: string;
  curso: string;
  categoria: string | null;
  estado: EstadoAsignacion;
  fecha_limite: string | null;
  aprobado_el: string | null;
  vence_el: string | null;
  puntaje: number | null;
  intentos: number;
}
