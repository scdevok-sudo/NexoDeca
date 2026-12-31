/**
 * pages/ForgotPasswordPage.tsx — Recuperación por DNI. Ruta: /olvide-contrasena · público.
 */
import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { requestPasswordRecovery } from '../api';
import { AuthCard } from '../components/AuthCard';

export function ForgotPasswordPage() {
  const [dni, setDni] = useState('');
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOk(null);
    setBusy(true);
    try {
      setOk(await requestPasswordRecovery(dni));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Olvidé mi contraseña">
      <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600">Ingresá tu DNI. Si no tenés email cargado, el Gerente te da una contraseña nueva.</p>
        <Input label="DNI" inputMode="numeric" value={dni} onChange={(e) => setDni(e.target.value)} />
        {ok && <Aviso tono="verde">{ok}</Aviso>}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <Button type="submit" className="w-full" loading={busy} disabled={!dni.trim()}>
          Recuperar contraseña
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/login" className={buttonClass('secondary')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver al ingreso
        </Link>
      </p>
    </AuthCard>
  );
}
