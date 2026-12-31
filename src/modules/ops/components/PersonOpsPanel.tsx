/**
 * components/PersonOpsPanel.tsx — Historial de OPS de una persona (se embebe en su ficha).
 * PERMISOS: RLS: el Capacitador solo ve las que cargó.
 */
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '../../../components/ui/EmptyState';
import { errorMessage } from '../../../lib/apiError';
import type { UUID } from '../../../types/common';
import { listOps } from '../api';
import { OpsTable } from './OpsTable';
import { TableSkeleton } from '../../../components/ui/Skeleton';

export function PersonOpsPanel({ personId }: { personId: UUID }) {
  const ops = useQuery({ queryKey: ['ops', 'person', personId], queryFn: () => listOps({ observadoId: personId }) });
  if (ops.isLoading) return <TableSkeleton rows={3} />;
  if (ops.isError) return <EmptyState tone="error" title="No se pudo cargar el historial" description={errorMessage(ops.error)} />;
  return <OpsTable rows={ops.data ?? []} />;
}
