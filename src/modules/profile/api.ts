/**
 * profile/api.ts — Datos y foto propios.
 * PERMISOS: my_profile() y las policies del bucket "fotos" (0051) limitan todo a la persona de la sesión.
 */
import { ApiError, fromPostgrestError } from '../../lib/apiError';
import { supabase } from '../../lib/supabase';
import type { UUID } from '../../types/common';

export interface MyProfile {
  person_id: UUID;
  dni: string;
  nombre: string;
  apellido: string;
  puesto: string | null;
  area: string | null;
}

/** null si la cuenta no tiene legajo vinculado. */
export async function getMyProfile(): Promise<MyProfile | null> {
  const { data, error } = await supabase.rpc('my_profile');
  if (error) throw fromPostgrestError(error);
  return (data as MyProfile[])[0] ?? null;
}

const fotos = () => supabase.storage.from('fotos');
const archivo = (personId: UUID) => `${personId}.jpg`;

/** URL temporal (1 h) de la foto, o null si todavía no cargó ninguna. */
export async function getMyPhotoUrl(personId: UUID): Promise<string | null> {
  const lista = await fotos().list('', { search: archivo(personId) });
  if (lista.error) throw new ApiError(500, 'No se pudo leer la foto');
  if (!lista.data.length) return null;
  const { data, error } = await fotos().createSignedUrl(archivo(personId), 3600);
  if (error) throw new ApiError(500, 'No se pudo leer la foto');
  return data.signedUrl;
}

export async function saveMyPhoto(personId: UUID, foto: Blob): Promise<void> {
  const { error } = await fotos().upload(archivo(personId), foto, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
  if (error) throw new ApiError(500, 'No se pudo guardar la foto');
}
