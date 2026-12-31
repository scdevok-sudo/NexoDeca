/**
 * ReportPreview.tsx — Vista previa del mes (o de una persona en el mes), sin generar archivos.
 * PERMISOS: Gerente y Capacitador (monthly_report_preview, 0045).
 */
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Table, type Column } from '../../../components/ui/Table';
import { errorMessage } from '../../../lib/apiError';
import { usePreviewReport } from '../hooks';
import type { PreviewRow } from '../types';
import { MESES } from './MonthYearPicker';
import { TableSkeleton } from '../../../components/ui/Skeleton';

const fecha = (iso: string) => iso.split('-').reverse().join('/');

export function ReportPreview({ filtro }: { filtro: { year: number; month: number; dni: string } }) {
  const list = usePreviewReport(filtro);
  const rows = list.data ?? [];
  const activas = new Set(rows.filter((r) => !r.anulada).map((r) => r.numero_registro)).size;
  const periodo = `${MESES[filtro.month - 1]} ${filtro.year}`;

  const columns: Column<PreviewRow>[] = [
    { header: 'Curso', render: (r) => r.curso },
    { header: 'Fecha', render: (r) => fecha(r.fecha_dictado) },
    { header: 'Registro', mono: true, render: (r) => r.numero_registro },
    { header: 'Capacitador', render: (r) => r.capacitador ?? '—' },
    ...(filtro.dni
      ? []
      : [
          { header: 'Persona', render: (r: PreviewRow) => r.persona ?? '—' },
          { header: 'DNI', mono: true, render: (r: PreviewRow) => r.dni ?? '—' },
        ]),
    { header: 'Puesto', render: (r) => r.puesto ?? '—' },
    {
      header: 'Resultado',
      render: (r) =>
        r.anulada ? (
          <Badge>Anulada</Badge>
        ) : r.resultado === 'aprobado' ? (
          <Badge tone="success">Aprobado</Badge>
        ) : (
          <Badge tone="warning">No aprobado</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2 shadow-card" aria-live="polite">
      <div className="px-2 pt-2">
        <h2 className="font-medium text-slate-900">
          Vista previa · {periodo}
          {filtro.dni && ` · DNI ${filtro.dni}`}
        </h2>
        {!list.isLoading && !list.isError && rows.length > 0 && (
          <p className="text-sm text-slate-600">
            {filtro.dni && `${rows[0].persona} · `}
            {activas} capacitaci{activas === 1 ? 'ón' : 'ones'}
            {!filtro.dni && ` · ${rows.filter((r) => r.persona).length} participaciones`}
          </p>
        )}
      </div>
      {list.isLoading ? (
        <TableSkeleton rows={4} />
      ) : list.isError ? (
        <EmptyState tone="error" title="No se pudo armar la vista previa" description={errorMessage(list.error)} />
      ) : (
        <div className="max-h-[32rem] overflow-y-auto">
          <Table
            rows={rows}
            rowKey={(r) => `${r.numero_registro}-${r.dni ?? 'anulada'}`}
            columns={columns}
            emptyText={filtro.dni ? `No hay capacitaciones para ese DNI en ${periodo}` : `No hay capacitaciones en ${periodo}`}
          />
        </div>
      )}
    </div>
  );
}
