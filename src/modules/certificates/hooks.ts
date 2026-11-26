/**
 * hooks.ts — Hooks de react-query sobre api.ts.
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - Definir claves de cache e invalidaciones al mutar.
 *  - Las GET son useQuery; el resto useMutation.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCertificatesByDni,
  listPersonCertificates,
  listTrainingCertificates,
  getCertificateDownloadUrl,
  generateCertificates,
  regenerateCertificate,
  verifyCertificate,
  createSignature,
  listSignatures,
  setSignatureActivo,
  setSignatureEnUso,
  updateSignature,
} from './api';
import type { SignatureSettingsFormValues } from './schemas';

const KEY = ['certificates'] as const;

/** Consulta pública: es una acción del usuario (enviar el DNI), no algo que se cachea. */
export function useLookupByDni() {
  return useMutation({
    mutationFn: (dni: string) => getCertificatesByDni(dni),
  });
}

export function useListPersonCertificates(personId: string) {
  return useQuery({
    queryKey: [...KEY, 'listPersonCertificates', personId],
    queryFn: () => listPersonCertificates(personId),
    enabled: Boolean(personId),
  });
}

export function useTrainingCertificates(trainingId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'listTrainingCertificates', trainingId],
    queryFn: () => listTrainingCertificates(trainingId),
    enabled: enabled && Boolean(trainingId),
  });
}

/** Pide la URL firmada y navega a ella: el PDF se descarga como adjunto, sin salir de la pantalla. */
export function useDownloadCertificate() {
  return useMutation({
    mutationFn: async (id: string) => {
      const url = await getCertificateDownloadUrl(id);
      window.location.assign(url);
    },
  });
}

export function useGenerateCertificates() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (trainingId: string) => generateCertificates(trainingId),
    // Cambia la capacitación (queda cerrada) y aparecen certificados nuevos.
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: KEY }), qc.invalidateQueries({ queryKey: ['trainings'] })]),
  });
}

/** Regenera el certificado de un asistente: el viejo queda 'reemplazado', aparece uno nuevo vigente. */
export function useRegenerateCertificate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attendeeId: string) => regenerateCertificate(attendeeId),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Verificación pública por id (la página a la que lleva el QR). */
export function useVerifyCertificate(id: string) {
  return useQuery({
    queryKey: [...KEY, 'verify', id],
    queryFn: () => verifyCertificate(id),
    enabled: Boolean(id),
    retry: false,
  });
}

/** `enabled`: solo el Gerente puede leer las firmas (RLS); para otro rol la consulta ni se hace. */
export function useSignatures(enabled = true) {
  return useQuery({ queryKey: [...KEY, 'signatures'], queryFn: listSignatures, enabled });
}

/** Mutaciones de la lista de firmas: todas refrescan la lista. */
function useSignatureMutation<V>(fn: (v: V) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'signatures'] }),
  });
}

export function useCreateSignature() {
  return useSignatureMutation(({ values, file }: { values: SignatureSettingsFormValues; file?: File | null }) =>
    createSignature(values, file),
  );
}

export function useUpdateSignature() {
  return useSignatureMutation(
    ({ id, values, file }: { id: string; values: SignatureSettingsFormValues; file?: File | null }) =>
      updateSignature(id, values, file),
  );
}

export function useSetSignatureActivo() {
  return useSignatureMutation(({ id, activo }: { id: string; activo: boolean }) => setSignatureActivo(id, activo));
}

export function useSetSignatureEnUso() {
  return useSignatureMutation((id: string | null) => setSignatureEnUso(id));
}
