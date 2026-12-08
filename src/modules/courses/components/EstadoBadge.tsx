import { Badge } from '../../../components/ui/Badge';
import type { EstadoAsignacion } from '../types';

const ESTADOS = {
  pendiente: { tone: 'warning', label: 'Pendiente' },
  vencido: { tone: 'danger', label: 'Vencido' },
  sin_intentos: { tone: 'danger', label: 'Sin intentos' },
  aprobado: { tone: 'success', label: 'Aprobado' },
} as const;

export function EstadoBadge({ estado }: { estado: EstadoAsignacion }) {
  return <Badge tone={ESTADOS[estado].tone}>{ESTADOS[estado].label}</Badge>;
}

export const fecha = (iso: string) => iso.split('-').reverse().join('/');
