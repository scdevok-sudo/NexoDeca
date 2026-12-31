/** AssignList.tsx — Asignar un curso a una o varias personas de la nómina activa. */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { CHECKBOX_CLASS } from '../../../components/ui/styles';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { errorMessage } from '../../../lib/apiError';
import { todayISO } from '../../../lib/dates';
import { assignCourse, coursePeople } from '../api';
import { EstadoBadge } from './EstadoBadge';

export function AssignList({ courseId, onDone }: { courseId: string; onDone: () => void }) {
  const qc = useQueryClient();
  const personas = useQuery({ queryKey: ['course-people', courseId], queryFn: () => coursePeople(courseId) });
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [buscar, setBuscar] = useState('');
  const [limite, setLimite] = useState('');
  const asignar = useMutation({
    mutationFn: () => assignCourse(courseId, elegidas, limite),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['course-people', courseId] }),
        qc.invalidateQueries({ queryKey: ['course-board'] }),
      ]);
      onDone();
    },
  });

  if (personas.isLoading) return <EmptyState tone="loading" title="Cargando…" />;
  if (personas.isError) return <Aviso tono="rojo">{errorMessage(personas.error)}</Aviso>;
  const texto = buscar.trim().toLowerCase();
  const visibles = (personas.data ?? []).filter((p) => !texto || `${p.nombre} ${p.dni} ${p.puesto}`.toLowerCase().includes(texto));
  const asignables = visibles.filter((p) => p.estado !== 'aprobado').map((p) => p.person_id);

  return (
    <div className="space-y-3">
      <Input label="Buscar por nombre, DNI o puesto" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <Input label="Fecha límite (opcional)" type="date" min={todayISO()} value={limite} onChange={(e) => setLimite(e.target.value)} />
      <Button type="button" variant="secondary" onClick={() => setElegidas([...new Set([...elegidas, ...asignables])])}>
        Elegir todas las que se ven
      </Button>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
        {visibles.map((p) => (
          <li key={p.person_id}>
            <label className="flex min-h-11 items-center gap-2 px-3 py-1.5 text-sm">
              <input
                type="checkbox"
                className={CHECKBOX_CLASS + ' disabled:cursor-not-allowed'}
                disabled={p.estado === 'aprobado'}
                checked={elegidas.includes(p.person_id)}
                onChange={(e) =>
                  setElegidas(e.target.checked ? [...elegidas, p.person_id] : elegidas.filter((x) => x !== p.person_id))
                }
              />
              <span className="flex-1">
                <span className="block text-slate-900">{p.nombre}</span>
                <span className="block text-xs text-slate-500">
                  DNI {p.dni}
                  {p.tiene_acceso ? '' : ' · sin acceso al sistema todavía'}
                </span>
              </span>
              {p.estado && <EstadoBadge estado={p.estado} />}
            </label>
          </li>
        ))}
        {!visibles.length && <li className="px-3 py-4 text-center text-sm text-slate-500">No hay personas activas</li>}
      </ul>
      {asignar.isError && <Aviso tono="rojo">{errorMessage(asignar.error)}</Aviso>}
      <Button type="button" className="w-full" disabled={!elegidas.length} loading={asignar.isPending} onClick={() => asignar.mutate()}>
        Asignar a {elegidas.length} persona(s)
      </Button>
    </div>
  );
}
