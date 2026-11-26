/**
 * components/ui/Aviso.tsx — Banner de error / advertencia / confirmación (receta de la demo, §2.10).
 * Módulo: Setup. Solo presentacional.
 *
 * rojo = errores (si son varios, pasar una <ul className="list-disc pl-4 space-y-0.5">), ámbar = advertencias o faltantes,
 * verde = confirmaciones. Los errores llevan role="alert"; el resto, role="status".
 */

import type { ReactNode } from 'react';

export type AvisoTono = 'rojo' | 'ambar' | 'verde';

interface Props {
  tono?: AvisoTono;
  titulo?: string;
  children?: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}

const TONOS: Record<AvisoTono, { caja: string; texto: string }> = {
  rojo: { caja: 'border-red-200 bg-red-50', texto: 'text-red-700' },
  ambar: { caja: 'border-amber-200 bg-amber-50', texto: 'text-amber-800' },
  verde: { caja: 'border-emerald-200 bg-emerald-50', texto: 'text-emerald-700' },
};

export function Aviso({ tono = 'ambar', titulo, children, className = '', role }: Props) {
  const t = TONOS[tono];
  return (
    <div
      role={role ?? (tono === 'rojo' ? 'alert' : 'status')}
      className={'rounded-lg border p-3.5 ' + t.caja + (className ? ' ' + className : '')}
    >
      {titulo && <p className={'text-sm font-semibold ' + t.texto}>{titulo}</p>}
      {children != null && children !== false && (
        <div className={'text-sm opacity-90 ' + t.texto + (titulo ? ' mt-1' : '')}>{children}</div>
      )}
    </div>
  );
}
