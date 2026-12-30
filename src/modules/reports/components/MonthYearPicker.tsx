/**
 * components/MonthYearPicker.tsx — Selector de mes y año.
 * Módulo: M9 · Reporte mensual YPF (spec §9)
 *
 * Qué tiene que hacer:
 *  - react-hook-form + monthYearSchema. Por defecto, el mes en curso.
 */

import { useForm } from 'react-hook-form';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { monthYearSchema } from '../schemas';
import type { ReportFormat } from '../types';

export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface FormValues {
  month: string;
  year: string;
  dni: string;
}

interface Props {
  onSubmit: (year: number, month: number, formato: ReportFormat) => void;
  /** Formato que se está generando ahora (null si no hay nada en curso). */
  loadingFormat: ReportFormat | null;
  /** Ver en pantalla, opcionalmente una sola persona (dni vacío = todo el mes). */
  onPreview: (year: number, month: number, dni: string) => void;
}

export function MonthYearPicker({ onSubmit, onPreview, loadingFormat }: Props) {
  const hoy = new Date();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      month: String(hoy.getMonth() + 1),
      year: String(hoy.getFullYear()),
      dni: '',
    },
  });

  /** formato null = vista previa. */
  const submit = (formato: ReportFormat | null) =>
    handleSubmit((v) => {
      const parsed = monthYearSchema.safeParse({
        year: Number(v.year),
        month: Number(v.month),
      });
      if (parsed.success) {
        const { year, month } = parsed.data;
        if (formato) return onSubmit(year, month, formato);
        const dni = v.dni.replace(/[.\s]/g, '');
        if (dni && !/^\d{7,8}$/.test(dni)) return setError('dni', { message: 'El DNI tiene que tener 7 u 8 dígitos' });
        return onPreview(year, month, dni);
      }
      // Cada error va a su campo; el de "mes futuro" es de todo el objeto (sin campo): se muestra en "Mes".
      for (const issue of parsed.error.issues) {
        setError(issue.path[0] === 'year' ? 'year' : 'month', {
          message: issue.message,
        });
      }
    });

  return (
    <form onSubmit={(e) => void submit(null)(e)} className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" noValidate>
      <Select
        label="Mes"
        options={MESES.map((m, i) => ({ value: String(i + 1), label: m }))}
        error={errors.month?.message}
        {...register('month')}
      />
      <Input
        label="Año"
        type="number"
        inputMode="numeric"
        min={2020}
        max={hoy.getFullYear()}
        error={errors.year?.message}
        {...register('year')}
      />
      <Input
        label="DNI (opcional, solo vista previa)"
        inputMode="numeric"
        maxLength={10}
        autoComplete="off"
        error={errors.dni?.message}
        {...register('dni')}
      />
      <div className="flex items-end">
        <Button type="submit" className="w-full">
          Vista previa
        </Button>
      </div>
      <div className="flex items-end">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          loading={loadingFormat === 'xlsx'}
          disabled={loadingFormat !== null}
          onClick={(e) => void submit('xlsx')(e)}
        >
          {loadingFormat === 'xlsx' ? 'Generando…' : 'Descargar Excel'}
        </Button>
      </div>
      <div className="flex items-end">
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          loading={loadingFormat === 'pdf'}
          disabled={loadingFormat !== null}
          onClick={(e) => void submit('pdf')(e)}
        >
          {loadingFormat === 'pdf' ? 'Generando…' : 'Descargar PDF'}
        </Button>
      </div>
    </form>
  );
}
