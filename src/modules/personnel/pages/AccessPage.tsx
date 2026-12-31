/**
 * pages/AccessPage.tsx — Accesos y contraseñas: alta de acceso, reseteo y vínculo de cuentas existentes.
 * - Ruta: /personnel/accesos · roles: gerente
 * PERMISOS: la verificación real está en la Edge Function manage-account.
 * REGLA DE NEGOCIO: la contraseña provisoria se muestra una sola vez para pasarla a mano o por WhatsApp.
 */
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { ROLE_LABELS, TODOS_LOS_ROLES } from '../../../lib/constants';
import type { Role } from '../../../types/common';
import { listAccounts, manageAccount, type Account, type AccountAction } from '../api';
import { useListPersonnel } from '../hooks';
import type { Person } from '../types';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

export function AccessPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('dni') ?? '');
  const term = search.trim();
  const esDni = /^[\d.\s]+$/.test(term);
  const people = useListPersonnel({ page: 1, dni: esDni ? term : undefined, q: esDni ? undefined : term || undefined });
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: listAccounts });

  return (
    <section className="space-y-6">
      <Link to="/personnel" className={buttonClass('secondary')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a Personal
      </Link>
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Accesos y contraseñas</h1>
        <p className="text-sm text-slate-600">
          Buscá a la persona por DNI o nombre para darle acceso o una contraseña provisoria. La va a tener que cambiar al
          ingresar.
        </p>
      </div>
      <Input label="DNI o nombre" value={search} onChange={(e) => setSearch(e.target.value)} />
      {people.isError || accounts.isError ? (
        <EmptyState tone="error" title="No se pudo cargar" description={errorMessage(people.error ?? accounts.error)} />
      ) : !people.data || !accounts.data ? (
        <CardsSkeleton count={2} />
      ) : people.data.data.length === 0 ? (
        <EmptyState title="No hay personas activas con esa búsqueda" />
      ) : (
        <ul className="space-y-3">
          {people.data.data.map((p) => (
            <PersonAccess key={p.id} person={p} accounts={accounts.data} />
          ))}
        </ul>
      )}
      {people.data && people.data.total > people.data.data.length && (
        <p className="text-sm text-slate-500">Hay más resultados: afiná la búsqueda.</p>
      )}
    </section>
  );
}

/** Acceso de una sola persona, para el popup de la ficha. */
export function PersonAccessPanel({ person }: { person: Person }) {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: listAccounts });
  if (accounts.isError) return <EmptyState tone="error" title="No se pudo cargar" description={errorMessage(accounts.error)} />;
  if (!accounts.data) return <CardsSkeleton count={2} />;
  return (
    <ul>
      <PersonAccess person={person} accounts={accounts.data} />
    </ul>
  );
}

function PersonAccess({ person, accounts }: { person: Person; accounts: Account[] }) {
  const qc = useQueryClient();
  const account = accounts.find((a) => a.personnelId === person.id);
  const sueltas = accounts.filter((a) => !a.personnelId);
  const [rol, setRol] = useState<Role>('supervisor');
  const [password, setPassword] = useState('');
  const [linkTo, setLinkTo] = useState('');
  const run = useMutation({
    mutationFn: (action: AccountAction) => manageAccount(action),
    onSuccess: () => {
      setPassword('');
      return qc.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
  const definida = password.trim() || undefined;

  return (
    <li className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-slate-900">
          {person.apellido}, {person.nombre} <span className="font-mono text-sm text-slate-500">{person.dni}</span>
        </p>
        {account ? (
          <Badge tone={account.provisoria ? 'warning' : 'success'}>
            {ROLE_LABELS[account.rol]}
            {account.provisoria ? ' · contraseña provisoria' : ''}
          </Badge>
        ) : (
          <Badge>Sin acceso</Badge>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {!account && (
          <Select
            label="Rol"
            value={rol}
            onChange={(e) => setRol(e.target.value as Role)}
            options={TODOS_LOS_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
        )}
        <Input
          label="Contraseña (opcional)"
          placeholder="Vacío = generar una"
          autoComplete="off"
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="self-end">
          <Button
            loading={run.isPending}
            onClick={() =>
              run.mutate(
                account
                  ? { accion: 'resetear', personnelId: person.id, password: definida }
                  : { accion: 'crear', personnelId: person.id, rol, password: definida },
              )
            }
          >
            {account ? 'Resetear contraseña' : 'Crear acceso'}
          </Button>
        </div>
      </div>

      {!account && sueltas.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 md:flex-row md:items-end">
          <Select
            label="O vincular una cuenta que ya existe"
            value={linkTo}
            onChange={(e) => setLinkTo(e.target.value)}
            options={[{ value: '', label: 'Elegí una cuenta' }].concat(
              sueltas.map((a) => ({ value: a.userId, label: `${a.nombre} (${ROLE_LABELS[a.rol]})` })),
            )}
          />
          <Button
            variant="secondary"
            disabled={!linkTo || run.isPending}
            onClick={() => run.mutate({ accion: 'vincular', personnelId: person.id, userId: linkTo })}
          >
            Vincular
          </Button>
        </div>
      )}

      {run.isError && <Aviso tono="rojo">{errorMessage(run.error)}</Aviso>}
      {run.data?.password && (
        <Aviso tono="verde" titulo="Contraseña provisoria (anotala ahora, no se vuelve a mostrar)">
          <span className="mr-3 select-all font-mono text-base">{run.data.password}</span>
          <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(run.data.password!)}>
            Copiar
          </Button>
        </Aviso>
      )}
    </li>
  );
}
