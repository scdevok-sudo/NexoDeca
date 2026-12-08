/**
 * pages/LoginPage.tsx — Pantalla de login (fuera del AppShell).
 * Módulo: M1 · Login y sesiones (spec §1)
 *
 * - Si ya hay sesión, redirige a la ruta de origen (solo rutas internas) o a la home.
 * - Ruta: /login · roles: público
 */

import { LINK_CLASS } from '../../../components/ui/styles';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { safeInternalPath } from '../../../lib/forms';
import { EmptyState } from '../../../components/ui/EmptyState';
import { PieMarca } from '../../../components/ui/PieMarca';
import { LoginForm } from '../components/LoginForm';

export function LoginPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = safeInternalPath((location.state as { from?: unknown } | null)?.from);

  if (loading) return <EmptyState tone="loading" title="Cargando sesión…" />;
  if (user) return <Navigate to={from} replace />;

  return (
    <main className="flex min-h-screen flex-col bg-slate-100">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <header className="mb-8 text-center">
            <img src="/logos/deca.png" alt="Deca Electromecánica" style={{ height: 72, width: 'auto' }} className="mx-auto mb-5 max-w-[min(340px,80vw)] object-contain" />
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">SGI — Módulo de Seguridad</h1>
            <p className="mt-1 text-sm text-slate-500">Sistema de Gestión Integrado</p>
          </header>
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-card">
            <p className="mb-6 text-sm text-slate-600">Ingresá con tu DNI, o con tu email si ya tenías cuenta.</p>
            <LoginForm onSuccess={() => navigate(from, { replace: true })} />
            <p className="mt-4 text-center text-sm">
              <Link to="/olvide-contrasena" className={LINK_CLASS}>
                Olvidé mi contraseña
              </Link>
            </p>
          </section>
          <p className="mt-5 text-center text-xs text-slate-400">
            ¿Querés ver tus certificados?{' '}
            <Link to="/consulta" className={LINK_CLASS + ' font-semibold'}>
              Consultá por DNI
            </Link>
          </p>
        </div>
      </div>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
          <PieMarca />
        </div>
      </footer>
    </main>
  );
}
