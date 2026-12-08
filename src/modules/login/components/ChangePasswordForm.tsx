/**
 * components/ChangePasswordForm.tsx — Contraseña nueva (primer ingreso, perfil o enlace de recuperación).
 * PERMISOS: lo verifica la Edge Function change-password (solo la propia cuenta).
 */
import { useState, type FormEvent } from 'react';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { errorMessage } from '../../../lib/apiError';
import { changePassword } from '../api';
import { passwordNueva } from '../schemas';

interface Props {
  /** false cuando la sesión viene del enlace de recuperación. */
  pedirActual: boolean;
  onDone: () => void;
}

export function ChangePasswordForm({ pedirActual, onDone }: Props) {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const check = passwordNueva.safeParse(nueva);
    if (!check.success) return setError(check.error.issues[0].message);
    if (nueva !== repetida) return setError('Las contraseñas no coinciden');
    setError(null);
    setBusy(true);
    try {
      await changePassword({ actual: pedirActual ? actual : undefined, nueva });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      {pedirActual && (
        <Input
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          value={actual}
          onChange={(e) => setActual(e.target.value)}
        />
      )}
      <Input label="Contraseña nueva" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
      <Input
        label="Repetir contraseña nueva"
        type="password"
        autoComplete="new-password"
        value={repetida}
        onChange={(e) => setRepetida(e.target.value)}
      />
      {error && <Aviso tono="rojo">{error}</Aviso>}
      <Button type="submit" className="w-full" loading={busy} disabled={(pedirActual && !actual) || !nueva || !repetida}>
        Guardar contraseña
      </Button>
    </form>
  );
}
