/**
 * components/PersonForm.tsx — Alta/edición de persona.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - react-hook-form + personSchema; selector de puestos activos (M3).
 */

import { CHECKBOX_CLASS } from '../../../components/ui/styles';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { errorMessage } from '../../../lib/apiError';
import { AREAS, AREA_PERSONA_NUEVA } from '../../../lib/constants';
import { FECHA_INGRESO_MIN, FECHA_SIN_DATO, todayISO } from '../../../lib/dates';
import { parseForm, faltaAlgo } from '../../../lib/forms';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { useListPositions } from '../../positions';
import { dniFieldSchema, personSchema, type PersonFormValues } from '../schemas';
import { useCreatePerson, useUpdatePerson } from '../hooks';
import { TIPOS_CONTRATO, type Person } from '../types';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  /** Si viene, es edición. */
  person?: Person;
  onSaved: (person: Person) => void;
  onCancel: () => void;
}

type FormValues = Omit<PersonFormValues, 'tipoContrato' | 'email'> & { tipoContrato: string; email: string };

export function PersonForm({ person, onSaved, onCancel }: Props) {
  const isEdit = Boolean(person);
  const positions = useListPositions();
  const create = useCreatePerson();
  const update = useUpdatePerson();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      dni: person?.dni ?? '',
      nombre: person?.nombre ?? '',
      apellido: person?.apellido ?? '',
      puestoId: person?.puestoId ?? '',
      area: person?.area ?? AREA_PERSONA_NUEVA,
      fechaIngreso: person?.fechaIngreso ?? '',
      tipoContrato: person?.tipoContrato ?? '',
      email: person?.email ?? '',
      activo: person?.activo ?? true,
    },
  });
  // Deshabilita el submit mientras falte un obligatorio; la validación real sigue siendo la de zod en el submit.
  const incompleto = faltaAlgo(useWatch({ control, name: ['dni', 'nombre', 'apellido', 'puestoId', 'fechaIngreso'] }));

  // REGLA DE NEGOCIO: solo puestos activos para asignar. En edición se muestra el actual aunque esté inactivo,
  // para no forzar un cambio de puesto (el trigger de la base solo valida cuando el puesto cambia).
  const options = [{ value: '', label: 'Seleccioná un puesto' }].concat(
    (positions.data ?? []).map((p) => ({ value: p.id, label: p.nombre })),
  );
  if (person && !options.some((o) => o.value === person.puestoId)) {
    options.push({ value: person.puestoId, label: (person.puestoNombre ?? 'Puesto actual') + ' (inactivo)' });
  }

  // Validación al salir del campo DNI (el submit sigue validando todo con zod).
  const checkDni = (value: string) => {
    const r = dniFieldSchema.safeParse(value);
    if (value.trim() === '') clearErrors('dni');
    else if (!r.success) setError('dni', { message: r.error.issues[0]?.message });
    else clearErrors('dni');
  };

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const data = parseForm(personSchema, values, setError);
    if (!data) return;
    try {
      const saved = person
        ? await update.mutateAsync([person.id, data])
        : await create.mutateAsync([{ ...data, activo: undefined }]);
      onSaved(saved);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
      <Input
        label="DNI"
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        error={errors.dni?.message}
        {...register('dni', { onBlur: (e) => checkDni(e.target.value) })}
      />
      <Input
        label="Fecha de ingreso"
        type="date"
        min={FECHA_INGRESO_MIN}
        max={todayISO()}
        error={errors.fechaIngreso?.message}
        {...register('fechaIngreso')}
      />
      {person?.fechaIngreso === FECHA_SIN_DATO && (
        <p className="text-xs text-slate-500 md:col-span-2">
          La fecha de ingreso 01/01/1950 es la que queda al importar sin ese dato: reemplazala por la real.
        </p>
      )}
      <Input label="Nombre" autoComplete="off" maxLength={80} error={errors.nombre?.message} {...register('nombre')} />
      <Input label="Apellido" autoComplete="off" maxLength={80} error={errors.apellido?.message} {...register('apellido')} />
      <Select
        label="Puesto"
        options={options}
        disabled={positions.isLoading}
        error={errors.puestoId?.message ?? (positions.isError ? 'No se pudieron cargar los puestos' : undefined)}
        {...register('puestoId')}
      />
      <Select
        label="Área"
        options={AREAS.map((a) => ({ value: a, label: a }))}
        error={errors.area?.message}
        {...register('area')}
      />
      <Select
        label="Tipo de contrato (opcional)"
        options={[{ value: '', label: 'Sin especificar' }].concat(TIPOS_CONTRATO.map((t) => ({ value: t, label: t })))}
        error={errors.tipoContrato?.message}
        {...register('tipoContrato')}
      />
      <Input
        label="Email (opcional)"
        type="email"
        autoComplete="off"
        maxLength={254}
        error={errors.email?.message}
        {...register('email')}
      />
      {isEdit && (
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" className={CHECKBOX_CLASS} {...register('activo')} />
          Activo
        </label>
      )}
      {serverError && (
        <Aviso tono="rojo" className="md:col-span-2" role="alert">
          {serverError}
        </Aviso>
      )}
      <div className="flex flex-col-reverse gap-2 md:col-span-2 md:flex-row md:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting || incompleto}>
          {isSubmitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear persona'}
        </Button>
      </div>
    </form>
  );
}