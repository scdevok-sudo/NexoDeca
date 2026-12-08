/**
 * components/PdfActions.tsx — Genera el PDF, lo descarga y permite compartir el acceso dentro del sistema.
 * PERMISOS: no hay enlaces públicos. El enlace que se comparte abre la app y pide ingresar; RLS decide qué se ve.
 */
import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { createOpsPdf } from '../api';

interface Props {
  input: Parameters<typeof createOpsPdf>[0];
  label: string;
  /** Nombre del archivo descargado. */
  nombre: string;
  disabled?: boolean;
}

/** Ruta de la app que muestra lo mismo que el PDF. */
function rutaApp(input: Props['input']): string {
  if ('opId' in input) return `/ops/${input.opId}`;
  const params = new URLSearchParams({ mes: input.mes, ...(input.tipo ? { tipo: input.tipo } : {}) });
  return `/ops?${params}`;
}

export function PdfActions({ input, label, nombre, disabled }: Props) {
  const pdf = useMutation({ mutationFn: createOpsPdf });
  const [copied, setCopied] = useState(false);
  // El PDF generado vale solo para lo que se pidió: si cambian los filtros, se vuelve a generar.
  const blob = JSON.stringify(pdf.variables) === JSON.stringify(input) ? pdf.data : undefined;
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const share = async () => {
    const link = window.location.origin + rutaApp(input);
    if (navigator.share) {
      await navigator.share({ title: nombre, url: link }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          loading={pdf.isPending}
          disabled={disabled}
          onClick={() => {
            setCopied(false);
            pdf.mutate(input);
          }}
        >
          {label}
        </Button>
        {url && (
          <a href={url} download={nombre} className={buttonClass('primary')}>
            Descargar PDF
          </a>
        )}
        <Button variant="secondary" disabled={disabled} onClick={() => void share()}>
          {copied ? 'Enlace copiado' : 'Compartir enlace'}
        </Button>
      </div>
      <p className="text-xs text-slate-500">
        El enlace pide ingresar al sistema. El PDF descargado se abre sin contraseña: tiene nombres, reenvialo con cuidado.
      </p>
      {pdf.isError && <Aviso tono="rojo">{errorMessage(pdf.error)}</Aviso>}
    </div>
  );
}
