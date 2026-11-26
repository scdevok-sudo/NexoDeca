/**
 * api.ts — Funciones que hablan con Supabase / Edge Functions.
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - Una función por endpoint de la sección API de la spec.
 *  - Todo acceso a datos por el cliente de Supabase (nunca SQL a mano desde el frontend).
 *  - PERMISOS: se verifican en RLS / Edge Functions; acá no alcanza con chequear el rol.
 *
 * Los PDF viven en un bucket privado (0016): nunca se leen directo. Se descargan con URLs firmadas de vida corta
 *   que arman las Edge Functions (certificates-by-dni para el público, certificate-download para uso interno).
 */

import { supabase } from '../../lib/supabase';
import { ApiError, fromFunctionsError, fromPostgrestError } from '../../lib/apiError';
import type { UUID } from '../../types/common';
import type {
  Certificate,
  CertificateStatus,
  CertificateVerification,
  CertificateSignature,
  PublicLookupResult,
  TrainingCertificate,
} from './types';
import { dniLookupSchema, signatureSettingsSchema, type SignatureSettingsFormValues } from './schemas';

const ERRORS = {
  '42501': 'No tenés permiso para ver certificados',
};

/**
 * GET /certificates/by-dni/{dni} → Edge Function certificates-by-dni (pública).
 * PERMISOS: público (sin login).
 * REGLA DE NEGOCIO: Solo DNI exacto: nunca listados ni búsqueda parcial por nombre.
 * REGLA DE NEGOCIO: la función responde 404 IGUAL si el DNI no existe o no tiene certificados; acá ambos casos
 *   se devuelven como lista vacía (la pantalla muestra un único mensaje genérico).
 * Errores: 400 si el DNI tiene formato inválido.
 */
export async function getCertificatesByDni(dni: string): Promise<PublicLookupResult> {
  const parsed = dniLookupSchema.safeParse({ dni });
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? 'DNI inválido');

  const { data, error } = await supabase.functions.invoke<PublicLookupResult>('certificates-by-dni', {
    body: { dni: parsed.data.dni },
  });
  if (error) {
    const apiError = await fromFunctionsError(error);
    if (apiError.status === 404) return { certificados: [] };
    throw apiError;
  }
  return { certificados: data?.certificados ?? [] };
}

/**
 * GET /personnel/{id}/certificates
 * PERMISOS: Gerente, Capacitador (RLS certificates_select, 0015).
 * Historial interno completo: todas las versiones (vigente, reemplazado, anulado), lo más nuevo primero.
 */
export async function listPersonCertificates(personId: UUID): Promise<Certificate[]> {
  const { data, error } = await supabase
    .from('certificates')
    .select(
      'id, numero_registro, estado, created_at, ' +
        'training_attendees!inner(person_id, training_id, trainings(fecha_dictado, training_topics(nombre)))',
    )
    .eq('training_attendees.person_id', personId)
    .order('created_at', { ascending: false });
  if (error) throw fromPostgrestError(error, ERRORS);

  const rows = (data ?? []) as unknown as {
    id: string;
    numero_registro: number;
    estado: CertificateStatus;
    created_at: string;
    training_attendees: {
      person_id: string;
      training_id: string;
      trainings: { fecha_dictado: string; training_topics: { nombre: string } | null } | null;
    };
  }[];
  return rows.map((r) => ({
    id: r.id,
    personId: r.training_attendees.person_id,
    trainingId: r.training_attendees.training_id,
    temaNombre: r.training_attendees.trainings?.training_topics?.nombre ?? 'Tema desconocido',
    fecha: r.training_attendees.trainings?.fecha_dictado ?? '',
    nroRegistro: r.numero_registro,
    estado: r.estado,
    emitidoEl: r.created_at,
  }));
}

/**
 * Certificados de los asistentes de una capacitación (para la tabla de asistentes, M6).
 * PERMISOS: Gerente, Capacitador (RLS certificates_select). No está en la spec: hace falta para descargar desde M6.
 */
export async function listTrainingCertificates(trainingId: UUID): Promise<TrainingCertificate[]> {
  const { data, error } = await supabase
    .from('certificates')
    .select('id, estado, created_at, training_attendees!inner(id, person_id, training_id)')
    .eq('training_attendees.training_id', trainingId)
    .order('created_at', { ascending: false });
  if (error) throw fromPostgrestError(error, ERRORS);
  const rows = (data ?? []) as unknown as {
    id: string;
    estado: CertificateStatus;
    training_attendees: { id: string; person_id: string };
  }[];
  return rows.map((r) => ({
    id: r.id,
    attendeeId: r.training_attendees.id,
    personId: r.training_attendees.person_id,
    estado: r.estado,
  }));
}

/**
 * GET /certificates/{id}/download → Edge Function certificate-download (uso interno).
 * PERMISOS: Gerente/Capacitador. El público descarga con las URLs que ya trae getCertificatesByDni.
 * Devuelve una URL firmada que vence a los 2 minutos (descarga el PDF como adjunto).
 */
export async function getCertificateDownloadUrl(id: UUID): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url: string }>('certificate-download', {
    body: { certificateId: id },
  });
  if (error) throw await fromFunctionsError(error);
  if (!data?.url) throw new ApiError(500, 'Respuesta vacía del servidor');
  return data.url;
}

/**
 * Cierra la capacitación y genera los certificados → Edge Function generate-certificates.
 * PERMISOS: Gerente (cualquiera) y Capacitador (las propias) — lo verifica la Edge Function.
 * REGLA DE NEGOCIO (decidido con Lucas, 2026-10-17): el "cierre" es explícito; después no se edita (M6).
 * REGLA DE NEGOCIO: PDF inmutable: nunca se sobrescribe un archivo.
 * Errores: 400 sin aprobados; 404; 409 anulada o ya cerrada.
 */
export async function generateCertificates(trainingId: UUID): Promise<{ generados: number }> {
  const { data, error } = await supabase.functions.invoke<{ generados: number }>('generate-certificates', {
    body: { trainingId },
  });
  if (error) throw await fromFunctionsError(error);
  return { generados: data?.generados ?? 0 };
}

/**
 * Regenera el certificado de UN asistente → Edge Function regenerate-certificate (RPC regenerate_certificate, 0030).
 * PERMISOS: Gerente (cualquiera) y Capacitador (las propias) — lo verifica la Edge Function.
 * REGLA DE NEGOCIO: el certificado vigente pasa a 'reemplazado' (su PDF se conserva) y sale uno nuevo, con el mismo
 *   número de registro, la firma en uso hoy y un PDF en un path nuevo (el PDF es inmutable y versionado).
 * Errores: 404; 409 capacitación anulada, sin certificados, asistente no aprobado o sin certificado vigente.
 */
export async function regenerateCertificate(attendeeId: UUID): Promise<{ id: UUID }> {
  const { data, error } = await supabase.functions.invoke<{ id: UUID }>('regenerate-certificate', {
    body: { attendeeId },
  });
  if (error) throw await fromFunctionsError(error);
  if (!data?.id) throw new ApiError(500, 'Respuesta vacía del servidor');
  return data;
}

/**
 * Verificación pública de un certificado por id → Edge Function certificate-verify (la abre el QR del PDF).
 * PERMISOS: público (sin login). Devuelve datos mínimos; nunca DNI ni el PDF.
 * Devuelve null si no existe (la función responde 404 igual para un id inexistente o mal formado).
 */
export async function verifyCertificate(id: string): Promise<CertificateVerification | null> {
  const { data, error } = await supabase.functions.invoke<CertificateVerification>('certificate-verify', { body: { id } });
  if (error) {
    const apiError = await fromFunctionsError(error);
    if (apiError.status === 404) return null;
    throw apiError;
  }
  return data ?? null;
}

const SIGNATURE_BUCKET = 'firmas-certificados';
const SIGNATURE_MAX_BYTES = 512 * 1024;
const SIGNATURE_COLUMNS = 'id, nombre, cargo, matricula, firma_path, activo, en_uso, created_at';

interface SignatureRow {
  id: string;
  nombre: string;
  cargo: string | null;
  matricula: string | null;
  firma_path: string | null;
  activo: boolean;
  en_uso: boolean;
  created_at: string;
}

function toSignature(r: SignatureRow): CertificateSignature {
  return {
    id: r.id,
    nombre: r.nombre,
    cargo: r.cargo ?? '',
    matricula: r.matricula ?? '',
    firmaPath: r.firma_path,
    activo: r.activo,
    enUso: r.en_uso,
    createdAt: r.created_at,
  };
}

/**
 * Lista de firmas del Responsable de Seg. e Higiene (0029): primero la que está en uso, después las activas y al final
 * las dadas de baja.
 * PERMISOS: solo Gerente (RLS cert_signatures_*).
 */
export async function listSignatures(): Promise<CertificateSignature[]> {
  const { data, error } = await supabase
    .from('certificate_signatures')
    .select(SIGNATURE_COLUMNS)
    .order('en_uso', { ascending: false })
    .order('activo', { ascending: false })
    .order('nombre');
  if (error) throw fromPostgrestError(error, ERRORS);
  return ((data ?? []) as SignatureRow[]).map(toSignature);
}

/** Sube la imagen (PNG, máx. 512 KB) con un nombre único: nunca pisa una imagen anterior (los PDF ya la llevan incrustada). */
async function uploadSignatureImage(file: File): Promise<string> {
  if (file.type !== 'image/png') throw new ApiError(400, 'La firma tiene que ser una imagen PNG');
  if (file.size > SIGNATURE_MAX_BYTES) throw new ApiError(400, 'La imagen pesa más de 512 KB');
  const path = `firma-${crypto.randomUUID()}.png`;
  const { error } = await supabase.storage.from(SIGNATURE_BUCKET).upload(path, file, { contentType: 'image/png', upsert: false });
  if (error) throw new ApiError(500, 'No se pudo subir la imagen de la firma');
  return path;
}

function parseSignature(values: SignatureSettingsFormValues) {
  const parsed = signatureSettingsSchema.safeParse(values);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Datos inválidos');
  return parsed.data;
}

/**
 * Alta de una firma (queda activa pero NO en uso: se elige aparte).
 * PERMISOS: solo Gerente (RLS + policies del bucket).
 */
export async function createSignature(values: SignatureSettingsFormValues, file?: File | null): Promise<void> {
  const d = parseSignature(values);
  const firmaPath = file ? await uploadSignatureImage(file) : null;
  const { data: auth } = await supabase.auth.getUser();
  const { error } = await supabase.from('certificate_signatures').insert({
    nombre: d.nombre,
    cargo: d.cargo || null,
    matricula: d.matricula || null,
    firma_path: firmaPath,
    created_by: auth.user?.id ?? null,
  });
  if (error) throw fromPostgrestError(error, ERRORS);
}

/**
 * Edición de nombre/cargo/matrícula y, si viene, reemplazo de la imagen.
 * REGLA DE NEGOCIO: los PDF ya emitidos no cambian (llevan la firma incrustada).
 */
export async function updateSignature(id: UUID, values: SignatureSettingsFormValues, file?: File | null): Promise<void> {
  const d = parseSignature(values);
  const firmaPath = file ? await uploadSignatureImage(file) : undefined;
  const { error } = await supabase
    .from('certificate_signatures')
    .update({
      nombre: d.nombre,
      cargo: d.cargo || null,
      matricula: d.matricula || null,
      ...(firmaPath ? { firma_path: firmaPath } : {}),
    })
    .eq('id', id);
  if (error) throw fromPostgrestError(error, ERRORS);
}

/** Baja lógica / reactivación. Nunca se borra una firma. Dar de baja la que está en uso la saca de uso (trigger 0029). */
export async function setSignatureActivo(id: UUID, activo: boolean): Promise<void> {
  const { error } = await supabase.from('certificate_signatures').update({ activo }).eq('id', id);
  if (error) throw fromPostgrestError(error, ERRORS);
}

/** Elige la firma que firma la próxima tanda (RPC set_certificate_signature_en_uso). `null` = ninguna (línea en blanco). */
export async function setSignatureEnUso(id: UUID | null): Promise<void> {
  const { error } = await supabase.rpc('set_certificate_signature_en_uso', { p_id: id });
  if (error) throw fromPostgrestError(error, ERRORS);
}
