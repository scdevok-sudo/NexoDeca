/**
 * QrPanel.tsx — QR para llegar al curso desde el celular.
 * REGLA DE NEGOCIO: no hay acceso anónimo; el enlace pide iniciar sesión y recién ahí muestra el curso.
 */
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Aviso } from '../../../components/ui/Aviso';
import { EmptyState } from '../../../components/ui/EmptyState';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { courseQr } from '../api';

export function QrPanel({ courseId, titulo, publicado }: { courseId: string; titulo: string; publicado: boolean }) {
  const qr = useQuery({ queryKey: ['course-qr', courseId], queryFn: () => courseQr(courseId) });
  if (qr.isLoading) return <EmptyState tone="loading" title="Generando…" />;
  if (qr.isError || !qr.data) return <Aviso tono="rojo">{errorMessage(qr.error)}</Aviso>;
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.data.svg)}`;

  return (
    <div className="space-y-3 text-center">
      {!publicado && <Aviso>El curso no está publicado: quien escanee todavía no va a poder hacerlo.</Aviso>}
      <img src={src} alt={`Código QR del curso ${titulo}`} className="mx-auto h-64 w-64" />
      <p className="break-all text-xs text-slate-500">{qr.data.url}</p>
      <a href={src} download={`qr-${titulo.replace(/[^\w-]+/g, '_')}.svg`} className={buttonClass('secondary')}>
        <Download className="h-4 w-4" aria-hidden="true" />
        Descargar para imprimir
      </a>
    </div>
  );
}
