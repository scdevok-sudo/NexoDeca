/**
 * components/SignatureForm.tsx — Alta / edición de una firma del Responsable de Seguridad e Higiene.
 * Módulo: M7 · Certificados (spec §7)
 *
 * react-hook-form + signatureSettingsSchema (el servidor repite las mismas reglas: CHECK cert_signatures_*, 0029).
 * Al editar, la imagen solo se reemplaza si se sube otra. Los certificados ya emitidos no cambian.
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { errorMessage } from '../../../lib/apiError';
import { parseForm } from '../../../lib/forms';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { FileInput } from '../../../components/ui/FileInput';
import { Input } from '../../../components/ui/Input';
import { signatureSettingsSchema, type SignatureSettingsFormValues } from '../schemas';
import { useCreateSignature, useUpdateSignature } from '../hooks';
import type { CertificateSignature } from '../types';

interface Props {
  /** Si viene, es edición. */
  signature?: CertificateSignature;
  onSaved: () => void;
  onCancel: () => void;
}

export function SignatureForm({ signature, onSaved, onCancel }: Props) {
  const create = useCreateSignature();
  const update = useUpdateSignature();
  const [file, setFile] = useState<File | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignatureSettingsFormValues>({
    defaultValues: {
      nombre: signature?.nombre ?? '',
      cargo: signature?.cargo ?? '',
      matricula: signature?.matricula ?? '',
    },
  });
  const pending = create.isPending || update.isPending;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const data = parseForm(signatureSettingsSchema, values, setError);
    if (!data) return;
    try {
      if (signature) await update.mutateAsync({ id: signature.id, values: data, file });
      else await create.mutateAsync({ values: data, file });
      onSaved();
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input label="Nombre y apellido" maxLength={120} error={errors.nombre?.message} {...register('nombre')} />
      <div className="grid gap-4 md:grid-cols-2">
        <Input label="Cargo" maxLength={120} error={errors.cargo?.message} {...register('cargo')} />
        <Input label="Matrícula" maxLength={60} error={errors.matricula?.message} {...register('matricula')} />
      </div>
      <FileInput
        label="Imagen de la firma (PNG, máx. 512 KB)"
        accept="image/png"
        buttonText="Subir imagen"
        file={file}
        onChange={setFile}
        hint={
          file
            ? 'Se sube al guardar.'
            : signature?.firmaPath
              ? 'Ya tiene una imagen. Subí otra solo si querés reemplazarla.'
              : 'Sin imagen, el certificado deja la línea en blanco para firmar a mano. Recomendado: fondo transparente.'
        }
      />
      {serverError && (
        <Aviso tono="rojo" role="alert">
          {serverError}
        </Aviso>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" loading={pending}>
          {signature ? 'Guardar cambios' : 'Agregar firma'}
        </Button>
      </div>
    </form>
  );
}
