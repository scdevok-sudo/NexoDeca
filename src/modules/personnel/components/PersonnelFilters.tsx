/**
 * components/PersonnelFilters.tsx — Filtros por DNI, nombre, puesto y estado.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - Sincronizar con query params de la URL.
 */

import { useForm, useWatch } from 'react-hook-form';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { FilterChip, FilterChipGroup } from '../../../components/ui/FilterChip';
import { useListPositions } from '../../positions';
import { TIPOS_CONTRATO, type PersonnelFilters as Filters } from '../types';

type FilterValues = Required<Pick<Filters, 'estado' | 'orden'>> & { dni: string; q: string; puestoId: string; tipoContrato: string };

interface Props {
  value: Filters;
  onChange: (filters: Filters) => void;
}

export function PersonnelFilters({ value, onChange }: Props) {
  const positions = useListPositions({ incluirInactivos: true });
  const { register, handleSubmit, reset, getValues, control } = useForm<FilterValues>({
    values: {
      dni: value.dni ?? '',
      q: value.q ?? '',
      puestoId: value.puestoId ?? '',
      tipoContrato: value.tipoContrato ?? '',
      estado: value.estado ?? 'activos',
      orden: value.orden ?? 'apellido_nombre',
    },
  });

  const toFilters = (v: FilterValues): Filters => ({
    dni: v.dni.trim() || undefined,
    q: v.q.trim() || undefined,
    puestoId: v.puestoId || undefined,
    tipoContrato: TIPOS_CONTRATO.find((t) => t === v.tipoContrato),
    estado: v.estado,
    orden: v.orden,
    page: 1,
  });
  const onSubmit = handleSubmit((v) => onChange(toFilters(v)));

  // Los chips (estado y orden) aplican al toque, conservando lo que ya se escribió en el resto de los campos.
  const estado = useWatch({ control, name: 'estado' });
  const orden = useWatch({ control, name: 'orden' });
  const applyChip = (patch: Partial<FilterValues>) => onChange(toFilters({ ...getValues(), ...patch }));

  const clear = () => {
    reset();
    onChange({ page: 1 });
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]" role="search">
      <Input label="DNI" inputMode="numeric" maxLength={10} {...register('dni')} />
      <Input label="Nombre o apellido" maxLength={100} {...register('q')} />
      <Select
        label="Puesto"
        // Si no se pueden cargar los puestos (ej. M3 pendiente) el selector queda deshabilitado, sin romper la pantalla.
        disabled={positions.isLoading || positions.isError}
        options={[{ value: '', label: 'Todos' }].concat(
          (positions.data ?? []).map((p) => ({ value: p.id, label: p.activo ? p.nombre : p.nombre + ' (inactivo)' })),
        )}
        {...register('puestoId')}
      />
      <Select
        label="Contrato"
        options={[{ value: '', label: 'Todos' }].concat(TIPOS_CONTRATO.map((t) => ({ value: t, label: t })))}
        {...register('tipoContrato')}
      />
      <div className="flex items-end gap-2 md:col-span-2 lg:col-span-1">
        <Button type="submit" className="flex-1 md:flex-none">
          Buscar
        </Button>
        <Button type="button" variant="secondary" onClick={clear}>
          Limpiar
        </Button>
      </div>
      <div className="flex flex-col gap-2 md:col-span-3 lg:col-span-5 sm:flex-row sm:flex-wrap sm:gap-x-6">
        <FilterChipGroup label="Estado">
          {([['activos', 'Activos'], ['inactivos', 'Inactivos'], ['todos', 'Todos']] as const).map(([v, l]) => (
            <FilterChip key={v} active={estado === v} onClick={() => applyChip({ estado: v })}>
              {l}
            </FilterChip>
          ))}
        </FilterChipGroup>
        <FilterChipGroup label="Ordenar por">
          {([['apellido_nombre', 'Apellido y nombre'], ['fecha_ingreso', 'Fecha de ingreso']] as const).map(([v, l]) => (
            <FilterChip key={v} active={orden === v} onClick={() => applyChip({ orden: v })}>
              {l}
            </FilterChip>
          ))}
        </FilterChipGroup>
      </div>
    </form>
  );
}
