/**
 * components/TrainingForm.tsx — Formulario de dictado + asistencia.
 * Módulo: M6 · Dictado y Asistencia (spec §6)
 *
 * Qué tiene que hacer:
 *  - react-hook-form + trainingSchema.
 */

import { TEXTAREA_CLASS } from '../../../components/ui/styles';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { errorMessage } from '../../../lib/apiError';
import { parseForm, faltaAlgo } from '../../../lib/forms';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { FECHA_DICTADO_MIN, todayISO } from '../../../lib/dates';
import { trainingSchema } from '../schemas';
import { useCreateTraining, useTopicOptions, useUpdateTraining } from '../hooks';
import type { TrainingDetail } from '../types';
import { AttendeePicker, type SelectedAttendee } from './AttendeePicker';
import { Aviso } from '../../../components/ui/Aviso';

/** Lo que maneja el form: la duración como texto (los inputs devuelven string); zod la convierte. */
interface FormValues {
  topicId: string;
  fecha: string;
  duracionHoras: string;
  temario: string;
  asistentes: SelectedAttendee[];
}

interface Props {
  /** Si viene, es edición. */
  training?: TrainingDetail;
  onSaved: (training: TrainingDetail) => void;
  onCancel: () => void;
}

export function TrainingForm({ training, onSaved, onCancel }: Props) {
  const isEdit = Boolean(training);
  const topics = useTopicOptions();
  const create = useCreateTraining();
  const update = useUpdateTraining();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      topicId: training?.topicId ?? '',
      fecha: training?.fecha ?? todayISO(),
      duracionHoras: training?.duracionHoras.toString() ?? '',
      temario: training?.temario ?? '',
      // En edición, cada asistente conserva el puesto que tenía al momento del curso (es lo que usa el servidor).
      asistentes: (training?.asistentes ?? []).map((a) => ({
        id: a.personId,
        personId: a.personId,
        dni: a.dni,
        nombre: a.nombre,
        apellido: a.apellido,
        puestoId: a.puestoIdAlDictar,
        puestoNombre: a.puestoNombreAlDictar,
        resultado: a.resultado,
      })),
    },
  });
  // Deshabilita el submit mientras falte un obligatorio; la validación real sigue siendo la de zod en el submit.
  const incompleto = faltaAlgo(useWatch({ control, name: ['topicId', 'fecha', 'duracionHoras', 'asistentes'] }));

  // REGLA DE NEGOCIO (decidido con Lucas, 2026-10-17): solo temas activos para lo nuevo. En edición se muestra
  //   también el tema actual aunque se haya desactivado después, para no forzar un cambio.
  const topicId = useWatch({ control, name: 'topicId' });
  const selectableTopics = (topics.data ?? []).filter((t) => t.activo || t.id === training?.topicId);
  const selectedTopic = topics.data?.find((t) => t.id === topicId);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const data = parseForm(trainingSchema, values, setError);
    if (!data) return;
    try {
      const saved = training ? await update.mutateAsync([training.id, data]) : await create.mutateAsync([data]);
      onSaved(saved);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="grid gap-4 rounded-lg border border-slate-200 bg-white shadow-card p-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="md:col-span-2 lg:col-span-1">
          <Select
            label="Curso"
            disabled={topics.isLoading}
            options={[{ value: '', label: topics.isLoading ? 'Cargando cursos…' : 'Elegí el curso' }].concat(
              selectableTopics.map((t) => ({ value: t.id, label: t.activo ? t.nombre : t.nombre + ' (inactivo)' })),
            )}
            error={errors.topicId?.message ?? (topics.isError ? 'No se pudieron cargar los cursos' : undefined)}
            {...register('topicId')}
          />
        </div>
        <Input label="Fecha de dictado" type="date" min={FECHA_DICTADO_MIN} max={todayISO()} error={errors.fecha?.message} {...register('fecha')} />
        <Input
          label="Duración real (horas)"
          type="number"
          inputMode="decimal"
          min={0}
          max={24}
          step="0.5"
          error={errors.duracionHoras?.message}
          {...register('duracionHoras')}
        />
        <label className="block text-sm md:col-span-2 lg:col-span-3">
          <span className="mb-1 block font-medium text-slate-700">Temario desarrollado</span>
          <textarea
            className={TEXTAREA_CLASS}
            rows={3}
            maxLength={2000}
            placeholder="Breve descripción de lo que se vio"
            {...register('temario')}
          />
          {errors.temario?.message && <span className="mt-1 block text-xs text-red-600">{errors.temario.message}</span>}
        </label>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
        {!selectedTopic && (
          <p className="mb-3 text-sm text-slate-500">Elegí el curso para ver si a cada persona le correspondía.</p>
        )}
        <Controller
          control={control}
          name="asistentes"
          render={({ field }) => (
            <AttendeePicker
              topic={selectedTopic}
              value={field.value}
              onChange={field.onChange}
              error={errors.asistentes?.message}
            />
          )}
        />
      </div>

      {serverError && (
        <Aviso tono="rojo" role="alert">
          {serverError}
        </Aviso>
      )}
      <div className="flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting || incompleto}>
          {isSubmitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Registrar capacitación'}
        </Button>
      </div>
    </form>
  );
}
