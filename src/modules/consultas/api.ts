/**
 * api.ts — Comunicación y consulta (F12).
 * PERMISOS: funciones de 0039. Los ingresos y su autor solo los devuelve la base a Gerente y Resp. de SyH.
 */
import { z } from 'zod';
import { AREAS, type Area } from '../../lib/constants';
import { supabase } from '../../lib/supabase';
import { ApiError, fromPostgrestError } from '../../lib/apiError';

export const TIPOS = { sugerencia: 'Sugerencia de mejora', reclamo: 'Reclamo' } as const;
export const ESTADOS = { recibida: 'Recibida', en_tratamiento: 'En tratamiento', cerrada: 'Cerrada' } as const;
export const DERIVACIONES = { mejora: 'Mejora', no_conformidad: 'No conformidad', rrhh: 'RRHH' } as const;

export interface MiConsulta {
  id: string;
  tipo: keyof typeof TIPOS;
  area: Area;
  texto: string;
  estado: keyof typeof ESTADOS;
  respuesta: string | null;
  created_at: string;
}

export interface Ingreso extends MiConsulta {
  autor_nombre: string;
  derivacion: keyof typeof DERIVACIONES | null;
  responsable_id: string | null;
  responsable_nombre: string | null;
}

export const consultaSchema = z.object({
  tipo: z.enum(['sugerencia', 'reclamo']),
  area: z.enum(AREAS, 'Elegí el área a la que va'),
  texto: z.string().trim().min(1, 'Escribí tu consulta').max(2000),
});

export interface Gestion {
  estado: keyof typeof ESTADOS;
  derivacion: string;
  responsable_id: string;
  respuesta: string;
}

async function rpc<T>(nombre: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(nombre, args);
  if (error) throw fromPostgrestError(error);
  return data as T;
}

export const misConsultas = () => rpc<MiConsulta[]>('my_consultas');
export const ingresos = () => rpc<Ingreso[]>('consultas_ingresos');

export async function crearConsulta(input: z.input<typeof consultaSchema>): Promise<void> {
  const parsed = consultaSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  await rpc('create_consulta', { p_tipo: parsed.data.tipo, p_texto: parsed.data.texto, p_area: parsed.data.area });
}

export const gestionarConsulta = (id: string, g: Gestion) =>
  rpc<void>('update_consulta', {
    p_id: id,
    p_estado: g.estado,
    p_derivacion: g.derivacion,
    p_responsable_id: g.responsable_id || null,
    p_respuesta: g.respuesta,
  });
