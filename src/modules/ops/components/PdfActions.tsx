/**
 * components/PdfActions.tsx — Genera el PDF y ofrece abrirlo o compartir el enlace (vence a los 7 días).
 */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { createOpsPdf } from '../api';

export function PdfActions({ input, label, disabled }: { input: Parameters<typeof createOpsPdf>[0]; label: string; disabled?: boolean }) {
  const pdf = useMutation({ mutationFn: createOpsPdf });
  const [copied, setCopied] = useState(false);
  // El enlace generado vale solo para lo que se pidió: si cambian los filtros, se vuelve a generar.
  const data = JSON.stringify(pdf.variables) === JSON.stringify(input) ? pdf.data : undefined;

  const share = async (url: string, title: string) => {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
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
        {data && (
          <>
            <a href={data.url} target="_blank" rel="noreferrer" className={buttonClass('primary')}>
              Abrir PDF
            </a>
            <Button variant="secondary" onClick={() => void share(data.url, data.nombre)}>
              {copied ? 'Enlace copiado' : 'Compartir enlace'}
            </Button>
          </>
        )}
      </div>
      {data && <p className="text-xs text-slate-500">El enlace vence en 7 días. Cualquiera que lo tenga puede ver el PDF.</p>}
      {pdf.isError && <Aviso tono="rojo">{errorMessage(pdf.error)}</Aviso>}
    </div>
  );
}
