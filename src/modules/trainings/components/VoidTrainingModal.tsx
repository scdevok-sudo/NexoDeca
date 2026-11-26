/**
 * components/VoidTrainingModal.tsx — Confirmación de anulación.
 * Módulo: M6 · Dictado y Asistencia (spec §6)
 *
 * Qué tiene que hacer:
 *  - Con certificados generados no se anula (void_training de 0030 responde 409; el detalle ni ofrece el botón).
 */

import { useState } from 'react';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { useVoidTraining } from '../hooks';
import type { Training } from '../types';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  training: Training | null;
  onClose: () => void;
}

export function VoidTrainingModal({ training, onClose }: Props) {
  const voidTraining = useVoidTraining();
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (!training) return;
    setError(null);
    try {
      await voidTraining.mutateAsync([training.id]);
      close();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal open={Boolean(training)} title="Anular capacitación" onClose={close}>
      <p className="text-sm text-slate-700">
        La capacitación Nro. <strong>{training?.nroRegistro}</strong> ({training?.topicNombre}) va a quedar anulada.
        No se borra: sigue visible en el historial y su número de registro no se vuelve a usar. Esta acción no se puede
        deshacer.
      </p>
      {error && (
        <Aviso tono="rojo" className="mt-2" role="alert">
          {error}
        </Aviso>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={voidTraining.isPending}>
          Anular
        </Button>
      </div>
    </Modal>
  );
}
