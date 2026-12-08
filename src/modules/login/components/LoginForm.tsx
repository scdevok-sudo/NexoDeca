/**
 * components/LoginForm.tsx — Formulario DNI o email + contraseña.
 */
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAuth } from '../../../auth/useAuth';
import { errorMessage } from '../../../lib/apiError';
import { parseForm, faltaAlgo } from '../../../lib/forms';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { loginSchema, type LoginFormValues } from '../schemas';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  onSuccess: () => void;
}

export function LoginForm({ onSuccess }: Props) {
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ defaultValues: { identificador: '', password: '' } });
  // Deshabilita el submit mientras falte un obligatorio; la validación real sigue siendo la de zod en el submit.
  const incompleto = faltaAlgo(useWatch({ control, name: ['identificador', 'password'] }));

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const data = parseForm(loginSchema, values, setError);
    if (!data) return;
    try {
      await signIn(data.identificador, data.password);
      onSuccess();
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input
        label="DNI o email"
        autoComplete="username"
        autoCapitalize="none"
        error={errors.identificador?.message}
        {...register('identificador')}
      />
      <Input
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      {serverError && (
        <Aviso tono="rojo" role="alert">
          {serverError}
        </Aviso>
      )}
      <Button type="submit" className="w-full" disabled={isSubmitting || incompleto}>
        {isSubmitting ? 'Ingresando…' : 'Ingresar'}
      </Button>
    </form>
  );
}
