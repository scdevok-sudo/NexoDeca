/**
 * api.ts — Acceso a datos de auditorías operativas.
 * PERMISOS: lectura por RLS; escritura solo por RPC (0041). Acá no se chequea nada que no se chequee en el servidor.
 */
import { supabase } from '../../lib/supabase';
import { ApiError, fromPostgrestError } from '../../lib/apiError';
import type { UUID } from '../../types/common';
import { auditSchema, type AuditInput } from './schemas';
import type { AuditItem, FieldAudit, Formulario } from './types';

const COLUMNS =
  'id, formulario, numero, fecha, autor_id, autor_nombre, lugar, supervisor_nombre, capataz_nombre, tecnico_nombre, ' +
  'contrato, detalle, observaciones, realizado_por, firma_png, anulada_at, anulada_motivo, ' +
  'field_audit_answers(item_id, respuesta, observacion)';
// El listado no necesita la firma (pesa) ni las respuestas.
const COLUMNS_LISTA = 'id, formulario, numero, fecha, autor_nombre, lugar, supervisor_nombre, realizado_por, anulada_at';

export async function listAudits(formulario: Formulario): Promise<FieldAudit[]> {
  const { data, error } = await supabase
    .from('field_audits')
    .select(COLUMNS_LISTA)
    .eq('formulario', formulario)
    .order('numero', { ascending: false })
    .limit(500);
  if (error) throw fromPostgrestError(error);
  return data as unknown as FieldAudit[];
}

export async function getAudit(id: UUID): Promise<FieldAudit> {
  const { data, error } = await supabase.from('field_audits').select(COLUMNS).eq('id', id).single();
  if (error) throw fromPostgrestError(error, { PGRST116: 'La auditoría no existe' });
  return data as unknown as FieldAudit;
}

export async function listItems(formulario: Formulario): Promise<AuditItem[]> {
  const { data, error } = await supabase
    .from('audit_items')
    .select('id, formulario, bloque_orden, bloque, codigo, orden, texto')
    .eq('formulario', formulario)
    .eq('activo', true)
    .order('bloque_orden')
    .order('orden');
  if (error) throw fromPostgrestError(error);
  return data as AuditItem[];
}

export async function listPeopleOptions(): Promise<{ id: UUID; nombre: string }[]> {
  const { data, error } = await supabase.rpc('op_personnel_options');
  if (error) throw fromPostgrestError(error);
  return data as { id: UUID; nombre: string }[];
}

export async function createAudit(input: AuditInput): Promise<UUID> {
  const parsed = auditSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  const { data, error } = await supabase.rpc('create_field_audit', { p: parsed.data });
  if (error) throw fromPostgrestError(error);
  return data as UUID;
}

export async function voidAudit(id: UUID, motivo: string): Promise<void> {
  const { error } = await supabase.rpc('void_field_audit', { p_id: id, p_motivo: motivo });
  if (error) throw fromPostgrestError(error);
}

/** Firma guardada del usuario que está en sesión (o null). PERMISOS: RLS de 0050, cada uno la suya. */
export async function getMySignature(userId: UUID): Promise<string | null> {
  const { data, error } = await supabase.from('user_signatures').select('png').eq('user_id', userId).maybeSingle();
  if (error) throw fromPostgrestError(error);
  return data?.png ?? null;
}

export async function saveMySignature(userId: UUID, png: string): Promise<void> {
  const { error } = await supabase.from('user_signatures').upsert({ user_id: userId, png });
  if (error) throw fromPostgrestError(error);
}
