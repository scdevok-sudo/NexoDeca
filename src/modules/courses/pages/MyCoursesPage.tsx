/**
 * MyCoursesPage.tsx — "Mis cursos". Ruta: /mis-cursos · cualquier persona con cuenta.
 * PERMISOS: my_courses (0037) devuelve solo lo de la sesión.
 */
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '../../../components/ui/EmptyState';
import { errorMessage } from '../../../lib/apiError';
import { myCourses } from '../api';
import { EstadoBadge, fecha } from '../components/EstadoBadge';
import type { MyCourse } from '../types';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

const GRUPOS: { titulo: string; incluye: (c: MyCourse) => boolean }[] = [
  { titulo: 'Pendientes', incluye: (c) => c.estado === 'pendiente' },
  { titulo: 'Vencidos o sin intentos', incluye: (c) => c.estado === 'vencido' || c.estado === 'sin_intentos' },
  { titulo: 'Aprobados', incluye: (c) => c.estado === 'aprobado' },
];

export function MyCoursesPage() {
  const list = useQuery({ queryKey: ['my-courses'], queryFn: myCourses });

  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Mis cursos</h1>
      {list.isLoading ? (
        <CardsSkeleton />
      ) : list.isError ? (
        <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />
      ) : !list.data?.length ? (
        <EmptyState title="Todavía no tenés cursos asignados" />
      ) : (
        GRUPOS.map((g) => {
          const cursos = list.data.filter(g.incluye);
          if (!cursos.length) return null;
          return (
            <div key={g.titulo} className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-600">
                {g.titulo} ({cursos.length})
              </h2>
              <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {cursos.map((c) => (
                  <li key={c.assignment_id}>
                    <Link
                      to={`/mis-cursos/curso/${c.course_id}`}
                      className="flex h-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-500"
                    >
                      <span className="space-y-1.5">
                        <span className="block font-semibold text-slate-900">{c.titulo}</span>
                        <EstadoBadge estado={c.estado} />
                        <span className="block text-xs text-slate-500">
                          {c.aprobado_el
                            ? `Aprobado el ${fecha(c.aprobado_el)}${c.vence_el ? ` · vence el ${fecha(c.vence_el)}` : ''}`
                            : c.fecha_limite
                              ? `Rendir antes del ${fecha(c.fecha_limite)}`
                              : (c.categoria ?? 'Sin fecha límite')}
                        </span>
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      )}
    </section>
  );
}
