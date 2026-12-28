/**
 * schemas.ts — Validación del alta de OPS. La RPC create_op y los CHECK de la tabla repiten todo en el servidor.
 */
import { z } from 'zod';
import { todayISO } from '../../lib/dates';

const texto = (max: number, falta: string) => z.string().trim().min(1, falta).max(max, `Máximo ${max} caracteres`);
const opcional = z.string().trim().max(2000, 'Máximo 2000 caracteres');

export const opSchema = z
  .object({
    fecha: z
      .string()
      .min(1, 'Indicá la fecha')
      .refine((f) => f <= todayISO(), 'La fecha no puede ser futura'),
    tipo: z.enum(['positiva', 'negativa'], 'Elegí el tipo'),
    observado_id: z.string().min(1, 'Elegí la persona observada'),
    supervisor_id: z.string(),
    estado: z.enum(['abierta', 'cerrada'], 'Indicá si queda abierta o cerrada'),
    responsable_id: z.string(),
    obra: texto(200, 'Indicá la obra o proyecto'),
    tarea: texto(200, 'Indicá la tarea'),
    observacion: texto(2000, 'Describí la observación'),
    accion_inmediata: opcional,
    accion_correctiva: opcional,
    medida_preventiva: opcional,
    plazo: z.string(),
    conductas: z.array(z.string()).min(1, 'Marcá al menos una conducta'),
  })
  .refine((v) => !v.plazo || v.plazo >= v.fecha, { path: ['plazo'], message: 'El plazo no puede ser anterior a la fecha' });

export type OpInput = z.input<typeof opSchema>;
