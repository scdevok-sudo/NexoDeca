/**
 * types.ts — Auditorías operativas: frentes de trabajo (R-03 PS-04) y visitas gerenciales (R-01 PO-05).
 */
import type { UUID } from '../../types/common';

export type Formulario = 'frente' | 'visita';
/**
 * ⚠ POLARIDAD INVERTIDA: en las Visitas gerenciales, el punto 1 ("Existe superposición de tareas") es el único donde
 * SI es lo MALO; en los otros ocho SI es lo bueno. Por eso la respuesta se guarda cruda y acá NO hay un "cumple".
 * Si alguien arma un resumen o conteo de "problemas encontrados", tiene que contar ese ítem al revés (ver 0041).
 * En los Frentes la etiqueta ya dice SI CUMPLE / NO CUMPLE, así que no hay ambigüedad.
 */
export type Respuesta = 'si' | 'no' | 'na';

export interface AuditItem {
  id: UUID;
  formulario: Formulario;
  bloque_orden: number;
  bloque: string | null;
  codigo: string | null;
  orden: number;
  texto: string;
}

export interface FieldAudit {
  id: UUID;
  formulario: Formulario;
  numero: number;
  fecha: string;
  autor_id: UUID;
  autor_nombre: string;
  lugar: string;
  supervisor_nombre: string | null;
  capataz_nombre: string | null;
  tecnico_nombre: string | null;
  contrato: string | null;
  detalle: string | null;
  observaciones: string | null;
  realizado_por: string;
  firma_png: string;
  anulada_at: string | null;
  anulada_motivo: string | null;
  field_audit_answers: { item_id: UUID; respuesta: Respuesta; observacion: string | null }[];
}

/** Textos y rutas de cada formulario. REGLA DE NEGOCIO: las etiquetas de respuesta son las del papel. */
export const FORMULARIOS: Record<
  Formulario,
  {
    ruta: string;
    titulo: string;
    codigo: string;
    prefijo: string;
    respuestas: Record<Respuesta, string>;
    campoObs: string;
    firmante: string;
    lugar: string;
  }
> = {
  frente: {
    ruta: '/auditorias/frentes',
    titulo: 'Auditorías de frentes de trabajo',
    codigo: 'R-03 PS-04 · Auditoría de control operativo',
    prefijo: 'AFT',
    respuestas: { si: 'SI CUMPLE', no: 'NO CUMPLE', na: 'NO APLICA' },
    campoObs: 'Observaciones',
    firmante: 'Inspeccionó',
    lugar: 'Lugar / planta',
  },
  visita: {
    ruta: '/auditorias/visitas',
    titulo: 'Visitas gerenciales a obra',
    codigo: 'R-01 PO-05 · Rev. 1',
    prefijo: 'VG',
    respuestas: { si: 'SI', no: 'NO', na: 'N/A' },
    campoObs: 'Comentarios',
    firmante: 'Visita realizada por',
    lugar: 'Lugar / proyecto',
  },
};
