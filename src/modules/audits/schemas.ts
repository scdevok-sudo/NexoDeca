/**
 * schemas.ts — Validación del alta de una auditoría. La RPC create_field_audit y los CHECK repiten todo en el servidor.
 */
import { z } from 'zod';
import { todayISO } from '../../lib/dates';

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);

export const auditSchema = z.object({
  formulario: z.enum(['frente', 'visita']),
  fecha: z.string().min(1, 'Indicá la fecha').refine((f) => f <= todayISO(), 'La fecha no puede ser futura'),
  lugar: texto(200).min(1, 'Indicá el lugar'),
  supervisor_id: z.string(),
  capataz_id: z.string(),
  tecnico_id: z.string(),
  contrato: texto(200),
  detalle: texto(2000),
  observaciones: texto(2000),
  realizado_por: texto(200).min(1, 'Indicá quién lo realizó'),
  firma_png: z.string().min(1, 'Falta la firma'),
  respuestas: z.array(
    z.object({ item_id: z.string(), respuesta: z.enum(['si', 'no', 'na']), observacion: texto(1000) }),
  ),
});
export type AuditInput = z.infer<typeof auditSchema>;
