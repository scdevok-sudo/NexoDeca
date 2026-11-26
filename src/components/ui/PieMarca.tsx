/**
 * components/ui/PieMarca.tsx — Pie de marca: logos de Nexoris y Deca + crédito de SCdev (demo §3.4).
 * Módulo: Setup. Se usa en el AppShell, el login y las páginas públicas.
 *
 * Los logos viven en /public/logos (reemplazar el archivo alcanza). Si uno falla, se muestra un recuadro con el nombre.
 * El alto va por logo: el de Nexoris es casi cuadrado y el de Deca apaisado.
 */

import { useState } from 'react';

interface Logo {
  nombre: string;
  descripcion: string;
  src: string;
  alto: number;
  altoCompacto: number;
}

const LOGOS: Logo[] = [
  { nombre: 'Nexoris', descripcion: 'Gestión y Seguridad Profesional', src: '/logos/nexoris.png', alto: 64, altoCompacto: 52 },
  { nombre: 'Deca Electromecánica S.A.', descripcion: 'Empresa cliente', src: '/logos/deca.png', alto: 40, altoCompacto: 32 },
];

function LogoPie({ logo, alto }: { logo: Logo; alto: number }) {
  const [fallo, setFallo] = useState(false);
  if (fallo) {
    return (
      <span
        className="inline-flex items-center rounded border border-dashed border-slate-300 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
        style={{ height: alto }}
      >
        {logo.nombre}
      </span>
    );
  }
  return (
    <img
      src={logo.src}
      alt={`${logo.nombre} — ${logo.descripcion}`}
      title={logo.descripcion}
      onError={() => setFallo(true)}
      style={{ height: alto, width: 'auto' }}
      className="max-w-[42vw] object-contain sm:max-w-none"
      loading="lazy"
    />
  );
}

interface Props {
  compacto?: boolean;
  className?: string;
}

export function PieMarca({ compacto = false, className = '' }: Props) {
  return (
    <div className={'flex flex-col items-center gap-4 sm:flex-row sm:justify-between ' + className}>
      <div className="flex items-center gap-6 sm:gap-9">
        {LOGOS.map((l) => (
          <LogoPie key={l.nombre} logo={l} alto={compacto ? l.altoCompacto : l.alto} />
        ))}
      </div>
      <p className="text-center text-[11px] text-slate-400 sm:text-right">Servicio y desarrollado por SCdev</p>
    </div>
  );
}
