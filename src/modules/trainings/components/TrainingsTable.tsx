/**
 * components/TrainingsTable.tsx — Listado paginado de capacitaciones.
 * Módulo: M6 · Dictado y Asistencia (spec §6)
 *
 * Qué tiene que hacer:
 *  - Mostrar estado (anulada) y nro de registro.
 */

import { Badge } from '../../../components/ui/Badge';
import { Table, type Column } from '../../../components/ui/Table';
import type { TrainingListItem } from '../types';

/** AAAA-MM-DD → DD/MM/AAAA sin pasar por Date (evita corrimientos de zona horaria). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

interface Props {
  rows: TrainingListItem[];
  /** El Gerente ve las de todos: se muestra quién la dictó. */
  showTrainer: boolean;
}

export function TrainingsTable({ rows, showTrainer }: Props) {
  const columns: Column<TrainingListItem>[] = [
    {
      header: 'Nro. registro',
      render: (t) => <span className="font-medium text-slate-900">{t.nroRegistro}</span>,
      mono: true,
    },
    { header: 'Fecha', render: (t) => formatDate(t.fecha) },
    { header: 'Curso', render: (t) => t.topicNombre },
  ];
  if (showTrainer)
    columns.push({
      header: 'Capacitador',
      render: (t) => t.capacitadorNombre ?? '—',
    });
  columns.push(
    { header: 'Asistentes', render: (t) => t.cantidadAsistentes, align: 'right', mono: true },
    {
      header: 'Estado',
      render: (t) =>
        t.estado === 'anulada' ? (
          <Badge tone="danger">Anulada</Badge>
        ) : t.tieneCertificados ? (
          <Badge tone="success">Certificada</Badge>
        ) : (
          <Badge tone="neutral">Activa</Badge>
        ),
    },
  );

  return (
    <Table
      columns={columns}
      rows={rows}
      rowKey={(t) => t.id}
      rowHref={(t) => `/trainings/${t.id}`}
      emptyText="No hay capacitaciones con esos filtros"
    />
  );
}
