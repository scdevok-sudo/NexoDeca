/**
 * components/ui/Avatar.tsx — Iniciales sobre un círculo brand-100/brand-800 (igual que la demo).
 * Módulo: Setup. Solo presentacional.
 */

interface Props {
  nombre: string;
  size?: 'sm' | 'md';
}

function iniciales(nombre: string): string {
  // Solo palabras con letras (descarta "(gerente)" suelto, números, etc.).
  const letras = nombre.split(/\s+/).map((p) => p.replace(/[^\p{L}]/gu, '')).filter(Boolean);
  if (letras.length === 0) return '?';
  const last = letras.length > 1 ? letras[letras.length - 1][0] : '';
  return (letras[0][0] + last).toUpperCase();
}

export function Avatar({ nombre, size = 'sm' }: Props) {
  return (
    <span
      aria-hidden="true"
      className={
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800 ' +
        (size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm')
      }
    >
      {iniciales(nombre)}
    </span>
  );
}
