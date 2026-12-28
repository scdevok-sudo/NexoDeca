/**
 * api.ts — Acceso a datos de OPS (F8).
 * PERMISOS: lectura por RLS; escritura solo por RPC (0033). Acá no se chequea nada que no se chequee en el servidor.
 */
import { supabase } from '../../lib/supabase';
import { ApiError, fromFunctionsError, fromPostgrestError } from '../../lib/apiError';
import type { UUID } from '../../types/common';
import { opSchema, type OpInput } from './schemas';
import type { BehaviorGroup, Op, OpEstado, OpFilters } from './types';

const COLUMNS =
  'id, numero, fecha, tipo, estado, autor_id, autor_nombre, observado_id, observado_nombre, supervisor_nombre, ' +
  'responsable_id, responsable_nombre, obra, tarea, observacion, accion_inmediata, accion_correctiva, medida_preventiva, plazo, ' +
  'firmado_at, derivada_rrhh_at, anulada_at, anulada_motivo, op_selected_behaviors(op_behaviors(id, nombre, op_behavior_groups(nombre)))';

const LOTE = 1000;

export async function listOps(f: OpFilters = {}): Promise<Op[]> {
  let desde = f.desde;
  let hasta = f.hasta;
  if (f.mes) {
    const [anio, mes] = f.mes.split('-').map(Number);
    desde = `${f.mes}-01`;
    hasta = `${f.mes}-${new Date(Date.UTC(anio, mes, 0)).getUTCDate()}`;
  }
  const all: Op[] = [];
  // PostgREST corta en 1000 filas: se pide por lotes para que los totales del dashboard no queden cortos.
  for (let from = 0; ; from += LOTE) {
    let query = supabase.from('ops').select(COLUMNS).order('numero', { ascending: false });
    if (desde) query = query.gte('fecha', desde);
    if (hasta) query = query.lte('fecha', hasta);
    if (f.tipo) query = query.eq('tipo', f.tipo);
    if (f.estado) query = query.eq('estado', f.estado);
    if (f.observadoId) query = query.eq('observado_id', f.observadoId);
    const { data, error } = await query.range(from, from + LOTE - 1);
    if (error) throw fromPostgrestError(error);
    all.push(...(data as unknown as Op[]));
    if (data.length < LOTE) return all;
  }
}

export async function getOp(id: UUID): Promise<Op> {
  const { data, error } = await supabase.from('ops').select(COLUMNS).eq('id', id).single();
  if (error) throw fromPostgrestError(error, { PGRST116: 'La OPS no existe' });
  return data as unknown as Op;
}

export async function getSignature(id: UUID): Promise<string | null> {
  const { data, error } = await supabase.from('op_signatures').select('png').eq('op_id', id).maybeSingle();
  if (error) throw fromPostgrestError(error);
  return data?.png ?? null;
}

export async function listBehaviorGroups(): Promise<BehaviorGroup[]> {
  const { data, error } = await supabase
    .from('op_behavior_groups')
    .select('id, nombre, op_behaviors(id, nombre, orden, activo)')
    .eq('activo', true)
    .order('orden');
  if (error) throw fromPostgrestError(error);
  return (data as BehaviorGroup[]).map((g) => ({
    ...g,
    op_behaviors: g.op_behaviors.filter((b) => b.activo).sort((a, b) => a.orden - b.orden),
  }));
}

export async function listPeopleOptions(): Promise<{ id: UUID; nombre: string }[]> {
  const { data, error } = await supabase.rpc('op_personnel_options');
  if (error) throw fromPostgrestError(error);
  return data as { id: UUID; nombre: string }[];
}

export async function createOp(input: OpInput): Promise<UUID> {
  const parsed = opSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  const { data, error } = await supabase.rpc('create_op', { p: parsed.data });
  if (error) throw fromPostgrestError(error);
  return data as UUID;
}

async function call(fn: string, args: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(fn, args);
  if (error) throw fromPostgrestError(error);
}

/** `seguimiento` solo va al reabrir una OPS cerrada; en los demás cambios el servidor lo ignora. */
export const setOpStatus = (id: UUID, estado: OpEstado, seguimiento?: { responsable_id: string; plazo: string }) =>
  call('set_op_status', {
    p_id: id,
    p_estado: estado,
    ...(seguimiento && { p_responsable: seguimiento.responsable_id || null, p_plazo: seguimiento.plazo || null }),
  });
export const signOp = (id: UUID, png: string) => call('sign_op', { p_id: id, p_png: png });
export const deriveOpRrhh = (id: UUID) => call('derive_op_rrhh', { p_id: id });
export const voidOp = (id: UUID, motivo: string) => call('void_op', { p_id: id, p_motivo: motivo });

/** POST functions/ops-report — PDF de una OPS o del mes. Llega en la respuesta autenticada (sin enlaces públicos). */
export async function createOpsPdf(input: { opId: UUID } | { mes: string; tipo?: string }): Promise<Blob> {
  const { data, error } = await supabase.functions.invoke<Blob>('ops-report', { body: input });
  if (error) throw await fromFunctionsError(error);
  if (!(data instanceof Blob)) throw new ApiError(500, 'El servidor no devolvió el PDF');
  return data;
}
