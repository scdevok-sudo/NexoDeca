/**
 * components/CreateTrainerForm.tsx — Formulario del Gerente para crear Capacitadores.
 *
 * PERMISOS: el rol 'capacitador' lo fija la Edge Function; este form no lo manda.
 */

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { errorMessage } from '../../../lib/apiError';
import { parseForm, faltaAlgo } from '../../../lib/forms';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { createTrainerSchema, type CreateTrainerFormValues } from '../schemas';
import { useCreateTrainerUser } from '../hooks';
import { Aviso } from '../../../components/ui/Aviso';

export function CreateTrainerForm() {
  const create = useCreateTrainerUser();
  const [serverError, setServerError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTrainerFormValues>({ defaultValues: { email: '', nombre: '', password: '' } });
  // Deshabilita el submit mientras falte un obligatorio; la validación real sigue siendo la de zod en el submit.
  const incompleto = faltaAlgo(useWatch({ control, name: ['nombre', 'email', 'password'] }));

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setCreated(null);
    const data = parseForm(createTrainerSchema, values, setError);
    if (!data) return;
    try {
      const user = await create.mutateAsync([data]);
      setCreated(user.email);
      reset();
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
      <Input label="Nombre y apellido" autoComplete="off" error={errors.nombre?.message} {...register('nombre')} />
      <Input label="Email" type="email" autoComplete="off" error={errors.email?.message} {...register('email')} />
      <Input
        label="Contraseña inicial"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <div className="flex items-end">
        <Button type="submit" disabled={isSubmitting || incompleto} className="w-full md:w-auto">
          {isSubmitting ? 'Creando…' : 'Crear capacitador'}
        </Button>
      </div>
      {serverError && (
        <Aviso tono="rojo" className="md:col-span-2" role="alert">
          {serverError}
        </Aviso>
      )}
      {created && (
        <Aviso tono="verde" className="md:col-span-2" role="status">
          Cuenta creada para {created}. Pasale la contraseña inicial por un canal privado.
        </Aviso>
      )}
    </form>
  );
}
