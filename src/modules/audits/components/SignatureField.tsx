/**
 * components/SignatureField.tsx — Firma de quien carga una auditoría: dibujada o la que tiene guardada.
 *
 * REGLA DE NEGOCIO: la firma guardada es del usuario en sesión; solo se ofrece usarla o guardarla si el nombre del
 * firmante es el suyo (si firma otra persona en el mismo dispositivo, la dibuja).
 * Si no se puede leer la firma guardada, se firma a mano como siempre.
 */
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { errorMessage } from '../../../lib/apiError';
import { SignaturePad } from '../../ops/components/SignaturePad';
import { getMySignature, saveMySignature } from '../api';

interface Props {
  value: string;
  onChange: (png: string) => void;
  /** Nombre escrito como firmante en el formulario. */
  firmante: string;
}

const normalizar = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

export function SignatureField({ value, onChange, firmante }: Props) {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const qc = useQueryClient();
  const key = ['my-signature', userId];
  const query = useQuery({ queryKey: key, queryFn: () => getMySignature(userId), enabled: Boolean(userId), retry: false });
  const save = useMutation({
    mutationFn: (png: string) => saveMySignature(userId, png),
    onSuccess: (_, png) => qc.setQueryData(key, png),
  });
  const guardada = query.data;
  const esMia = normalizar(firmante) === normalizar(user?.nombre ?? '');

  // Si después de usar la guardada se cambia el nombre del firmante, esa firma ya no corresponde.
  useEffect(() => {
    if (!esMia && value && value === guardada) onChange('');
  }, [esMia, value, guardada, onChange]);

  if (value) {
    return (
      <div className="space-y-2">
        <img src={value} alt="Firma cargada" className="max-h-32 rounded-md border border-slate-200" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => onChange('')}>
            Volver a firmar
          </Button>
          {esMia && query.isSuccess && value !== guardada && (
            <Button type="button" variant="secondary" loading={save.isPending} onClick={() => save.mutate(value)}>
              {guardada ? 'Reemplazar mi firma guardada' : 'Guardar para la próxima vez'}
            </Button>
          )}
        </div>
        {value === guardada && <p className="text-xs text-slate-500">Es tu firma guardada.</p>}
        {save.isError && <Aviso tono="rojo">{errorMessage(save.error)}</Aviso>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start">
      <div className="min-w-0 flex-1 md:max-w-xl">
        <SignaturePad saving={false} onSave={onChange} label="Firma" saveLabel="Confirmar firma" />
      </div>
      {esMia && guardada && (
        <Button type="button" variant="secondary" onClick={() => onChange(guardada)}>
          Usar mi firma guardada
        </Button>
      )}
    </div>
  );
}
