/**
 * pages/OpsListPage.tsx — Listado, filtros y reporte mensual. Ruta: /ops · todos los roles menos el Operario.
 * PERMISOS: RLS decide qué OPS ve cada uno.
 */
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { todayISO } from '../../../lib/dates';
import { listOps } from '../api';
import { OpsTable } from '../components/OpsTable';
import { PdfActions } from '../components/PdfActions';
import { ESTADO_LABELS, type OpEstado, type OpTipo } from '../types';
import { TableSkeleton } from '../../../components/ui/Skeleton';

export function OpsListPage() {
  const [params, setParams] = useSearchParams();
  const mes = params.has('mes') ? params.get('mes')! : todayISO().slice(0, 7);
  const tipo = (params.get('tipo') || undefined) as OpTipo | undefined;
  const estado = (params.get('estado') || undefined) as OpEstado | undefined;
  const filters = { mes: mes || undefined, tipo, estado };
  const ops = useQuery({ queryKey: ['ops', 'list', filters], queryFn: () => listOps(filters) });

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value || key === 'mes') next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900">Observaciones preventivas (OPS)</h1>
          <p className="text-sm text-slate-600">Conductas observadas en el trabajo, su seguimiento y la firma de la persona.</p>
        </div>
        <Link to="/ops/new" className={buttonClass('primary')}>
          Nueva OPS
        </Link>
      </div>

      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card md:grid-cols-3">
        <Input label="Mes" type="month" value={mes} onChange={(e) => set('mes', e.target.value)} />
        <Select
          label="Tipo"
          value={tipo ?? ''}
          onChange={(e) => set('tipo', e.target.value)}
          options={[
            { value: '', label: 'Todas' },
            { value: 'positiva', label: 'Positivas' },
            { value: 'negativa', label: 'Negativas' },
          ]}
        />
        <Select
          label="Estado"
          value={estado ?? ''}
          onChange={(e) => set('estado', e.target.value)}
          options={[{ value: '', label: 'Todos' }].concat(Object.entries(ESTADO_LABELS).map(([value, label]) => ({ value, label })))}
        />
      </div>

      <div className="space-y-1">
        <PdfActions input={{ mes, tipo }} label="Generar reporte del mes (PDF)" nombre={`reporte-ops-${mes}.pdf`} disabled={!mes} />
        <p className="text-xs text-slate-500">El reporte incluye las OPS del mes y tipo elegidos, sin las anuladas.</p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        {ops.isLoading ? (
          <TableSkeleton columns={7} />
        ) : ops.isError ? (
          <EmptyState tone="error" title="No se pudieron cargar las OPS" description={errorMessage(ops.error)} />
        ) : (
          <OpsTable rows={ops.data ?? []} />
        )}
      </div>
    </section>
  );
}
