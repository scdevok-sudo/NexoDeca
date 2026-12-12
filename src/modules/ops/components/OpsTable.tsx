/**
 * components/OpsTable.tsx — Listado de OPS (también se usa en la ficha de la persona).
 */
import { Badge } from '../../../components/ui/Badge';
import { Table } from '../../../components/ui/Table';
import { todayISO } from '../../../lib/dates';
import { ESTADO_LABELS, type Op } from '../types';

export const formatFecha = (iso: string) => iso.split('-').reverse().join('/');
/** Plazo de seguimiento vencido en una OPS todavía no cerrada. */
export const vencida = (op: Op) => !op.anulada_at && op.estado !== 'cerrada' && Boolean(op.plazo) && op.plazo! < todayISO();

export function OpEstadoBadges({ op }: { op: Op }) {
  if (op.anulada_at) return <Badge>Anulada</Badge>;
  return (
    <span className="inline-flex flex-wrap justify-end gap-1">
      <Badge tone={op.estado === 'cerrada' ? 'success' : 'neutral'}>{ESTADO_LABELS[op.estado]}</Badge>
      {!op.firmado_at && <Badge tone="warning">Pendiente de firma</Badge>}
      {vencida(op) && <Badge tone="danger">Plazo vencido</Badge>}
      {op.derivada_rrhh_at && <Badge tone="warning">RRHH</Badge>}
    </span>
  );
}

export function OpsTable({ rows }: { rows: Op[] }) {
  return (
    <Table
      rows={rows}
      rowKey={(o) => o.id}
      rowHref={(o) => `/ops/${o.id}`}
      emptyText="No hay observaciones con esos filtros"
      columns={[
        { header: 'N.º', mono: true, render: (o) => `OPS ${o.numero}` },
        { header: 'Fecha', render: (o) => formatFecha(o.fecha) },
        { header: 'Tipo', render: (o) => <Badge tone={o.tipo === 'positiva' ? 'success' : 'danger'}>{o.tipo === 'positiva' ? 'Positiva' : 'Negativa'}</Badge> },
        { header: 'Observado', render: (o) => o.observado_nombre },
        { header: 'Obra', render: (o) => o.obra },
        { header: 'Cargó', render: (o) => o.autor_nombre },
        { header: 'Estado', render: (o) => <OpEstadoBadges op={o} /> },
      ]}
    />
  );
}
