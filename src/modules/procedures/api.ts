/**
 * api.ts — Procedimientos (F7). PERMISOS: RLS y RPC publish_procedure (0034).
 */
import { z } from 'zod';
import { supabase } from '../../lib/supabase';
import { ApiError, fromPostgrestError } from '../../lib/apiError';

export interface Procedure {
  id: string;
  codigo: string;
  titulo: string;
  version: string;
  fecha: string;
  drive_url: string | null;
}

export const procedureSchema = z.object({
  codigo: z.string().trim().min(1, 'Ingresá el código').max(40),
  titulo: z.string().trim().min(1, 'Ingresá el título').max(200),
  version: z.string().trim().min(1, 'Ingresá la versión').max(20),
  fecha: z.string().min(1, 'Ingresá la fecha'),
  drive_url: z
    .string()
    .trim()
    .max(1000)
    .refine((s) => s === '' || /^https:\/\/\S+$/.test(s), 'El enlace tiene que empezar con https://'),
});

export type ProcedureInput = z.input<typeof procedureSchema>;

export async function listProcedures(): Promise<Procedure[]> {
  const { data, error } = await supabase
    .from('procedures')
    .select('id, codigo, titulo, version, fecha, drive_url')
    .eq('vigente', true)
    .order('codigo');
  if (error) throw fromPostgrestError(error);
  return data;
}

export async function publishProcedure(input: ProcedureInput): Promise<void> {
  const parsed = procedureSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  const d = parsed.data;
  const { error } = await supabase.rpc('publish_procedure', {
    p_codigo: d.codigo,
    p_titulo: d.titulo,
    p_version: d.version,
    p_fecha: d.fecha,
    p_drive_url: d.drive_url,
  });
  if (error) throw fromPostgrestError(error, { '23505': 'Esa versión del procedimiento ya existe' });
}
