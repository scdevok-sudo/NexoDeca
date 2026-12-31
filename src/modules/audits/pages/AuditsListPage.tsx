/**
 * pages/AuditsListPage.tsx — Listado de auditorías de un formulario. Rutas: /auditorias/frentes · /auditorias/visitas.
 * PERMISOS: Gerente y Resp. de SyH ven todas; el Capacitador, las de frentes; el Supervisor, las de su frente (RLS).
 */
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { ROLES_CARGA_AUDITORIAS, ROLES_CARGA_FRENTES } from '../../../lib/constants';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Table } from '../../../components/ui/Table';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { listAudits } from '../api';
import { FORMULARIOS, type Formulario } from '../types';
import { TableSkeleton } from '../../../components/ui/Skeleton';

export const formatFecha = (iso: string) => iso.split('-').reverse().join('/');

export function AuditsListPage({ formulario }: { formulario: Formulario }) {
  const f = FORMULARIOS[formulario];
  const { user } = useAuth();
  const cargan = formulario === 'frente' ? ROLES_CARGA_FRENTES : ROLES_CARGA_AUDITORIAS;
  const list = useQuery({ queryKey: ['audits', formulario], queryFn: () => listAudits(formulario) });

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900">{f.titulo}</h1>
          <p className="text-sm text-slate-600">{f.codigo}</p>
        </div>
        {user && cargan.includes(user.rol) && (
          <Link to={`${f.ruta}/nueva`} className={buttonClass('primary')}>
            Nueva
          </Link>
        )}
      </div>
      {list.isLoading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
          <TableSkeleton columns={6} />
        </div>
      ) : list.isError ? (
        <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />
      ) : (
        <Table
          rows={list.data ?? []}
          rowKey={(a) => a.id}
          rowHref={(a) => `${f.ruta}/${a.id}`}
          emptyText="Todavía no hay registros"
          columns={[
            { header: 'N.º', mono: true, render: (a) => `${f.prefijo} ${a.numero}` },
            { header: 'Fecha', render: (a) => formatFecha(a.fecha) },
            { header: f.lugar, render: (a) => a.lugar },
            { header: 'Supervisor', render: (a) => a.supervisor_nombre ?? '—' },
            { header: f.firmante, render: (a) => a.realizado_por },
            { header: 'Estado', render: (a) => (a.anulada_at ? <Badge>Anulada</Badge> : <Badge tone="success">Firmada</Badge>) },
          ]}
        />
      )}
    </section>
  );
}
