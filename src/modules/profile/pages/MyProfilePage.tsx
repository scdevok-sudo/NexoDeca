/**
 * pages/MyProfilePage.tsx — Mi perfil: datos propios, foto, contraseña y firma guardada. Ruta: /perfil · todos los roles.
 * PERMISOS: todo lo que se lee o escribe acá es de la propia sesión (RLS, my_profile y change-password).
 */
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Skeleton } from '../../../components/ui/Skeleton';
import { errorMessage } from '../../../lib/apiError';
import { ROLE_LABELS } from '../../../lib/constants';
import { ChangePasswordForm } from '../../login/components/ChangePasswordForm';
import { getMyProfile } from '../api';
import { PhotoSection } from '../components/PhotoSection';
import { SavedSignatureSection } from '../components/SavedSignatureSection';

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <h2 className="font-semibold text-slate-900">{titulo}</h2>
      {children}
    </section>
  );
}

export function MyProfilePage() {
  const { user, reload } = useAuth();
  const perfil = useQuery({ queryKey: ['my-profile', user?.id], queryFn: getMyProfile });
  // Cambia después de cada cambio de contraseña: remonta el formulario vacío.
  const [cambios, setCambios] = useState(0);
  if (!user) return null;

  const p = perfil.data;
  const datos = [
    ['Nombre', p ? `${p.apellido}, ${p.nombre}` : user.nombre],
    ['DNI', p?.dni],
    ['Puesto', p?.puesto],
    ['Área', p?.area],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-slate-900">Mi perfil</h1>
        <p className="text-sm text-slate-600">{ROLE_LABELS[user.rol]}</p>
      </div>

      <Seccion titulo="Mis datos">
        {perfil.isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <>
            {perfil.isError && <Aviso tono="rojo">{errorMessage(perfil.error)}</Aviso>}
            <dl className="grid gap-4 sm:grid-cols-2">
              {datos.map(([label, valor]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className="text-sm text-slate-900">{valor ?? '—'}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-slate-500">
              {perfil.isSuccess && !p
                ? 'Tu cuenta no está vinculada a un legajo, por eso faltan datos y no se puede cargar la foto. La vincula el Gerente desde Accesos y contraseñas.'
                : 'Estos datos los carga Personal. Si hay un error, avisales.'}
            </p>
          </>
        )}
      </Seccion>

      {p && (
        <Seccion titulo="Foto">
          <PhotoSection personId={p.person_id} />
        </Seccion>
      )}

      <Seccion titulo="Cambiar contraseña">
        <div className="max-w-sm space-y-3">
          {cambios > 0 && <Aviso tono="verde">La contraseña quedó cambiada.</Aviso>}
          <ChangePasswordForm
            key={cambios}
            pedirActual
            onDone={() => {
              setCambios((n) => n + 1);
              void reload();
            }}
          />
        </div>
      </Seccion>

      <Seccion titulo="Firma guardada">
        <SavedSignatureSection userId={user.id} />
      </Seccion>
    </div>
  );
}
