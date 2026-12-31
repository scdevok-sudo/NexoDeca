/**
 * PhotoSection.tsx — Foto para la credencial: se elige o se saca, se ve el recorte y recién ahí se guarda.
 */
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRound } from 'lucide-react';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Skeleton } from '../../../components/ui/Skeleton';
import { errorMessage } from '../../../lib/apiError';
import type { UUID } from '../../../types/common';
import { getMyPhotoUrl, saveMyPhoto } from '../api';
import { desdeArchivo } from '../foto';
import { CameraCapture } from './CameraCapture';

const MARCO = 'aspect-[3/4] w-40 shrink-0 rounded-md border border-slate-200';

export function PhotoSection({ personId }: { personId: UUID }) {
  const qc = useQueryClient();
  const key = ['my-photo', personId];
  const query = useQuery({ queryKey: key, queryFn: () => getMyPhotoUrl(personId) });
  const input = useRef<HTMLInputElement>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [camara, setCamara] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState(false);
  const save = useMutation({
    mutationFn: async (jpg: string) => saveMyPhoto(personId, await (await fetch(jpg)).blob()),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: key });
      setNueva(null);
    },
  });

  const elegir = async (file: File | undefined) => {
    if (!file) return;
    setErrorArchivo(false);
    save.reset();
    try {
      setNueva(await desdeArchivo(file));
    } catch {
      setErrorArchivo(true);
    }
  };
  const vista = nueva ?? query.data;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      {query.isLoading ? (
        <Skeleton className={MARCO} />
      ) : vista ? (
        <img src={vista} alt={nueva ? 'Foto nueva, sin guardar' : 'Tu foto'} className={MARCO + ' object-cover'} />
      ) : (
        <div className={MARCO + ' flex items-center justify-center bg-slate-50'}>
          <UserRound className="h-12 w-12 text-slate-300" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm text-slate-600">
          Es la que se va a usar en la credencial de los cursos que la emiten. De frente, con buena luz y sin casco ni anteojos de sol.
        </p>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void elegir(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {nueva ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" loading={save.isPending} onClick={() => save.mutate(nueva)}>
              Guardar foto
            </Button>
            <Button type="button" variant="secondary" disabled={save.isPending} onClick={() => setNueva(null)}>
              Cancelar
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => input.current?.click()}>
              {query.data ? 'Subir otra foto' : 'Subir foto'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setCamara(true)}>
              Usar la cámara
            </Button>
          </div>
        )}
        {errorArchivo && <Aviso tono="rojo">Ese archivo no se pudo abrir como imagen. Probá con una foto JPG o PNG.</Aviso>}
        {query.isError && <Aviso tono="rojo">{errorMessage(query.error)}</Aviso>}
        {save.isError && <Aviso tono="rojo">{errorMessage(save.error)}</Aviso>}
      </div>
      <Modal open={camara} title="Sacar foto" onClose={() => setCamara(false)}>
        <CameraCapture
          onCapture={(jpg) => {
            save.reset();
            setNueva(jpg);
            setCamara(false);
          }}
        />
      </Modal>
    </div>
  );
}
