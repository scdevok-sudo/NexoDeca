/**
 * components/CloseTrainingModal.tsx — Confirmación de "Cerrar y generar certificados".
 * Módulo: M6 · Dictado y Asistencia (spec §6) + M7 · Certificados (spec §7)
 *
 * REGLA DE NEGOCIO (decidido con Lucas, 2026-10-17): el cierre es explícito. Genera un certificado por asistente
 *   aprobado y desde ahí la capacitación no se edita (si un certificado está mal, se regenera ese certificado).
 */

import { useState } from 'react';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { LINK_CLASS } from '../../../components/ui/styles';
import { useGenerateCertificates, useSignatures } from '../../certificates';
import type { TrainingDetail } from '../types';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  training: TrainingDetail | null;
  onClose: () => void;
}

export function CloseTrainingModal({ training, onClose }: Props) {
  const generate = useGenerateCertificates();
  // Solo el Gerente puede leer las firmas (RLS): a él se le muestra con cuál va a salir la tanda y puede cambiarla.
  const { user } = useAuth();
  const isGerente = user?.rol === 'gerente';
  const signatures = useSignatures(isGerente && Boolean(training));
  const firmaActiva = signatures.data?.find((s) => s.enUso);
  const [error, setError] = useState<string | null>(null);
  const aprobados = training?.asistentes.filter((a) => a.resultado === 'aprobado').length ?? 0;

  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (!training) return;
    setError(null);
    try {
      await generate.mutateAsync(training.id);
      close();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal open={Boolean(training)} title="Cerrar y generar certificados" onClose={close}>
      <div className="space-y-2 text-sm text-slate-700">
        <p>
          Se va a generar {aprobados === 1 ? '1 certificado' : `${aprobados} certificados`} en PDF, uno por cada
          asistente aprobado de la capacitación Nro. <strong>{training?.nroRegistro}</strong>.
        </p>
        {isGerente && signatures.isSuccess && (
          <p>
            Firma que se va a usar:{' '}
            <strong>{firmaActiva ? firmaActiva.nombre : 'ninguna (línea en blanco para firmar a mano)'}</strong>.{' '}
            <Link to="/certificate-signature" className={LINK_CLASS}>
              Cambiar firma
            </Link>
          </p>
        )}
        <Aviso tono="ambar">
          Después de cerrarla <strong>no se va a poder editar</strong>. Revisá antes los asistentes y sus resultados.
        </Aviso>
      </div>
      {error && (
        <Aviso tono="rojo" className="mt-2" role="alert">
          {error}
        </Aviso>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={close} disabled={generate.isPending}>
          Cancelar
        </Button>
        <Button onClick={() => void confirm()} loading={generate.isPending}>
          {generate.isPending ? 'Generando…' : 'Cerrar y generar'}
        </Button>
      </div>
    </Modal>
  );
}
