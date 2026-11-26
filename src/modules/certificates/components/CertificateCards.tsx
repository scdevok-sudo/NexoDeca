/**
 * components/CertificateCards.tsx — Certificados como tarjetas-link con ícono en caja (demo §4.5).
 * Módulo: M7 · Certificados (spec §7). Usado en la consulta pública por DNI (cada tarjeta descarga el PDF).
 */

import { Award, Download } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';
import { FOCUS_RING } from '../../../components/ui/styles';
import type { CertificateListItem } from './CertificateList';

/** AAAA-MM-DD → DD/MM/AAAA sin pasar por Date (evita corrimientos de zona horaria). */
function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export function CertificateCards({ items }: { items: CertificateListItem[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((c) => (
        <li key={c.id}>
          <a
            href={c.downloadUrl}
            className={
              'flex h-full gap-3.5 rounded-lg border border-slate-200 bg-white p-4 shadow-card transition-all duration-150 ' +
              'hover:border-brand-300 hover:shadow-md motion-reduce:transition-none ' +
              FOCUS_RING
            }
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-100">
              <Award className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-slate-900">{c.temaNombre}</span>
              <span className="mt-1.5 flex flex-wrap items-center gap-2">
                <Badge tone="success">Vigente</Badge>
              </span>
              <span className="mt-1.5 block text-xs text-slate-500">
                {formatDate(c.fecha)} · Nro. <span className="font-mono tabular-nums">{c.nroRegistro}</span>
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                <Download className="h-4 w-4" aria-hidden="true" />
                Descargar PDF
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
