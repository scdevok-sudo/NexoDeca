/**
 * SavedSignatureSection.tsx — Ver o reemplazar la firma guardada (0050) sin entrar a una auditoría.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { errorMessage } from '../../../lib/apiError';
import type { UUID } from '../../../types/common';
import { getMySignature, saveMySignature } from '../../audits/api';
import { SignaturePad } from '../../ops/components/SignaturePad';

export function SavedSignatureSection({ userId }: { userId: UUID }) {
  const qc = useQueryClient();
  // Misma clave que SignatureField: lo que se cambia acá lo ven las auditorías.
  const key = ['my-signature', userId];
  const query = useQuery({ queryKey: key, queryFn: () => getMySignature(userId), retry: false });
  const [dibujando, setDibujando] = useState(false);
  const save = useMutation({
    mutationFn: (png: string) => saveMySignature(userId, png),
    onSuccess: (_, png) => {
      qc.setQueryData(key, png);
      setDibujando(false);
    },
  });

  if (query.isLoading) return <Skeleton className="h-32 w-full max-w-xl" />;
  if (query.isError) return <Aviso tono="rojo">{errorMessage(query.error)}</Aviso>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        {query.data
          ? 'La podés usar al firmar auditorías y visitas. Cambiarla no altera lo que ya firmaste.'
          : 'Todavía no guardaste una firma. Guardala para no dibujarla en cada auditoría.'}
      </p>
      {query.data && !dibujando ? (
        <>
          <img src={query.data} alt="Tu firma guardada" className="max-h-32 rounded-md border border-slate-200" />
          <Button type="button" variant="secondary" onClick={() => setDibujando(true)}>
            Reemplazar firma
          </Button>
        </>
      ) : (
        <>
          <SignaturePad saving={save.isPending} onSave={(png) => save.mutate(png)} label="Tu firma" />
          {query.data && (
            <Button type="button" variant="secondary" onClick={() => setDibujando(false)}>
              Cancelar
            </Button>
          )}
        </>
      )}
      {save.isError && <Aviso tono="rojo">{errorMessage(save.error)}</Aviso>}
    </div>
  );
}
