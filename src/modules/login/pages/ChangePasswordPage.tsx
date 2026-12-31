/**
 * pages/ChangePasswordPage.tsx — Mi contraseña. Fuera del AppShell: es la única pantalla que ve quien tiene una
 * contraseña provisoria.
 * - Rutas: /cambiar-password (sesión) y /restablecer (enlace de recuperación por email).
 */
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LINK_CLASS, buttonClass } from '../../../components/ui/styles';
import { safeInternalPath } from '../../../lib/forms';
import { sinEmailPropio } from '../api';
import { AuthCard } from '../components/AuthCard';
import { ChangePasswordForm } from '../components/ChangePasswordForm';

export function ChangePasswordPage({ recovery = false }: { recovery?: boolean }) {
  const { user, loading, signOut, reload } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = safeInternalPath((location.state as { from?: unknown } | null)?.from);
  const [done, setDone] = useState(false);
  const [sinEmail, setSinEmail] = useState(false);
  useEffect(() => {
    void sinEmailPropio().then(setSinEmail);
  }, [user?.mustChangePassword]);

  if (loading) return <EmptyState tone="loading" title="Cargando…" />;
  if (!user) {
    return (
      <AuthCard title={recovery ? 'Enlace vencido' : 'Iniciá sesión'}>
        <p className="mb-4 text-sm text-slate-600">
          {recovery ? 'El enlace no es válido o ya venció. Pedí uno nuevo.' : 'Tenés que ingresar para cambiar la contraseña.'}
        </p>
        <Link to={recovery ? '/olvide-contrasena' : '/login'} className={buttonClass('primary', 'w-full')}>
          Continuar
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={user.mustChangePassword ? 'Elegí tu contraseña' : 'Cambiar contraseña'}>
      {user.mustChangePassword && (
        <Aviso className="mb-4">Estás usando una contraseña provisoria. Cambiala para poder entrar.</Aviso>
      )}
      {done ? (
        <div className="space-y-4">
          <Aviso tono="verde">La contraseña quedó cambiada.</Aviso>
          <Button className="w-full" onClick={() => navigate(destino, { replace: true })}>
            Continuar
          </Button>
        </div>
      ) : (
        <ChangePasswordForm pedirActual={!recovery} pedirEmail={Boolean(user.mustChangePassword) && sinEmail} onDone={() => void reload().then(() => setDone(true))} />
      )}
      <p className="mt-4 text-center text-sm">
        {user.mustChangePassword ? (
          <button type="button" className={LINK_CLASS} onClick={() => void signOut()}>
            Salir
          </button>
        ) : (
          <Link to="/" className={buttonClass('secondary')}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al inicio
          </Link>
        )}
      </p>
    </AuthCard>
  );
}
