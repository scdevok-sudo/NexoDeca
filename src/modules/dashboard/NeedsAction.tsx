/**
 * NeedsAction.tsx — "Necesita acción": lo que el Gerente tiene que resolver, con el enlace para hacerlo.
 * REGLA DE NEGOCIO: es la situación de hoy, sobre todas las OPS no anuladas (no depende del período elegido).
 * TODO(consultar a Santi): a partir de cuántos días una OPS sin firmar se considera atrasada (hoy 7).
 */
import { CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LINK_CLASS } from '../../components/ui/styles';
import { todayISO } from '../../lib/dates';
import { vencida } from '../ops/components/OpsTable';
import type { Op } from '../ops/types';

export const DIAS_SIN_FIRMA = 7;
const MAX_ITEMS = 3;

const dias = (desde: string) => Math.round((Date.parse(todayISO()) - Date.parse(desde.slice(0, 10))) / 86_400_000);
const hace = (desde: string) => (dias(desde) === 1 ? 'hace 1 día' : `hace ${dias(desde)} días`);

const TONOS = {
  critico: { caja: 'border-red-300 bg-red-50', texto: 'text-red-800' },
  atencion: { caja: 'border-amber-300 bg-amber-50', texto: 'text-amber-800' },
};

interface Grupo {
  titulo: string;
  tono: keyof typeof TONOS;
  total: number;
  items: { key: string; to: string; texto: string; dato: string }[];
  todos?: { to: string; texto: string };
}

export function NeedsAction({ ops, formacionVencida, puedeVerVencimientos }: { ops: Op[]; formacionVencida: number; puedeVerVencimientos: boolean }) {
  const activas = ops.filter((o) => !o.anulada_at);
  const grupo = (titulo: string, tono: Grupo['tono'], lista: Op[], desde: (o: Op) => string, verbo: string): Grupo => ({
    titulo,
    tono,
    total: lista.length,
    // Lo más viejo primero.
    items: [...lista]
      .sort((a, b) => desde(a).localeCompare(desde(b)))
      .slice(0, MAX_ITEMS)
      .map((o) => ({ key: o.id, to: `/ops/${o.id}`, texto: `#${o.numero} · ${o.observado_nombre}`, dato: `${verbo} ${hace(desde(o))}` })),
    todos: lista.length > MAX_ITEMS ? { to: '/ops', texto: `Ver las ${lista.length} en OPS` } : undefined,
  });

  const grupos: Grupo[] = [
    grupo('OPS con plazo vencido', 'critico', activas.filter(vencida), (o) => o.plazo!, 'venció'),
    {
      titulo: 'Formación obligatoria vencida',
      tono: 'critico' as const,
      total: formacionVencida,
      items: [],
      todos: puedeVerVencimientos ? { to: '/compliance', texto: 'Ver quiénes en Vencimientos' } : undefined,
    },
    grupo(
      `OPS sin firmar hace más de ${DIAS_SIN_FIRMA} días`,
      'atencion',
      activas.filter((o) => !o.firmado_at && dias(o.fecha) > DIAS_SIN_FIRMA),
      (o) => o.fecha,
      'cargada',
    ),
    grupo(
      'Derivadas a RRHH sin resolver',
      'atencion',
      activas.filter((o) => o.derivada_rrhh_at && o.estado !== 'cerrada'),
      (o) => o.derivada_rrhh_at!,
      'derivada',
    ),
  ].filter((g) => g.total > 0);

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900">Necesita acción</h2>
      {grupos.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          No hay nada atrasado ni vencido.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {grupos.map((g) => (
            <section key={g.titulo} className={'flex flex-col rounded-lg border p-4 ' + TONOS[g.tono].caja}>
              <p className={'text-3xl font-semibold tabular-nums ' + TONOS[g.tono].texto}>{g.total}</p>
              <h3 className="text-sm font-semibold text-slate-900">{g.titulo}</h3>
              {g.items.length > 0 && (
                <ul className="mt-2 divide-y divide-black/5 border-t border-black/10 text-sm">
                  {g.items.map((i) => (
                    <li key={i.key}>
                      <Link to={i.to} className="block py-1.5 hover:underline">
                        <span className="block truncate text-slate-900">{i.texto}</span>
                        <span className={'text-xs ' + TONOS[g.tono].texto}>{i.dato}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {g.todos && (
                <Link to={g.todos.to} className={LINK_CLASS + ' mt-auto pt-2 text-sm'}>
                  {g.todos.texto}
                </Link>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
