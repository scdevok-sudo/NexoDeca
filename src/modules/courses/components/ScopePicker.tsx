/**
 * ScopePicker.tsx — Alcance por puesto de un curso: a qué puestos les corresponde.
 * REGLA DE NEGOCIO: solo se ofrecen puestos activos, más los que el curso ya tenía (para no sacarlos sin querer).
 */
import { Button } from '../../../components/ui/Button';
import { CHECKBOX_CLASS } from '../../../components/ui/styles';
import { useListPositions } from '../../positions';

export function ScopePicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const positions = useListPositions({ incluirInactivos: true });
  const options = (positions.data ?? []).filter((p) => p.activo || value.includes(p.id));

  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">Puestos a los que aplica</legend>
      <div className="mb-2 flex gap-2">
        <Button type="button" variant="secondary" disabled={!options.length} onClick={() => onChange(options.map((p) => p.id))}>
          Todos
        </Button>
        <Button type="button" variant="secondary" disabled={!value.length} onClick={() => onChange([])}>
          Ninguno
        </Button>
      </div>
      {positions.isError ? (
        <p className="text-sm text-red-600">No se pudieron cargar los puestos</p>
      ) : (
        <div className="grid gap-x-4 sm:grid-cols-2">
          {options.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 sm:min-h-8">
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                checked={value.includes(p.id)}
                onChange={(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((id) => id !== p.id))}
              />
              {p.activo ? p.nombre : p.nombre + ' (inactivo)'}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
