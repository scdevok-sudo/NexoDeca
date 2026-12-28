/**
 * components/ReopenForm.tsx — Reapertura de una OPS cerrada: pide responsable y plazo de seguimiento.
 * REGLA DE NEGOCIO: si la OPS queda abierta o en seguimiento, se le puede asignar seguimiento (igual que en el alta).
 */
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { listPeopleOptions } from '../api';
import type { Op } from '../types';

interface Props {
  op: Op;
  saving: boolean;
  onConfirm: (seguimiento: { responsable_id: string; plazo: string }) => void;
  onCancel: () => void;
}

export function ReopenForm({ op, saving, onConfirm, onCancel }: Props) {
  const [responsableId, setResponsableId] = useState(op.responsable_id ?? '');
  const [plazo, setPlazo] = useState(op.plazo ?? '');
  const [error, setError] = useState<string>();
  const people = useQuery({ queryKey: ['ops', 'people'], queryFn: listPeopleOptions });

  const options = [{ value: '', label: 'Sin asignar' }].concat((people.data ?? []).map((p) => ({ value: p.id, label: p.nombre })));
  // Un responsable dado de baja no viene en la lista: se agrega para no mostrar "Sin asignar" cuando sí hay uno.
  if (op.responsable_id && !options.some((o) => o.value === op.responsable_id))
    options.push({ value: op.responsable_id, label: op.responsable_nombre ?? '' });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (plazo && plazo < op.fecha) {
      setError('El plazo no puede ser anterior a la fecha');
      return;
    }
    setError(undefined);
    onConfirm({ responsable_id: responsableId, plazo });
  };

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3">
      {people.isError && <Aviso tono="rojo">{errorMessage(people.error)}</Aviso>}
      <Select label="Responsable del seguimiento" options={options} value={responsableId} onChange={(e) => setResponsableId(e.target.value)} />
      <Input label="Plazo de seguimiento" type="date" min={op.fecha} value={plazo} error={error} onChange={(e) => setPlazo(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>
          Reabrir OPS
        </Button>
        <button type="button" className={buttonClass('secondary')} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
