/**
 * components/RegenerateCertificateModal.tsx — Confirmación de "Regenerar certificado" (un asistente).
 * Módulo: M6 · Dictado y Asistencia (spec §6) + M7 · Certificados (spec §7)
 *
 * REGLA DE NEGOCIO (decidido con Santi, 2026-11-26): un certificado con error se regenera de a uno; la capacitación
 *   no se anula ni se edita. El PDF anterior queda como 'reemplazado' (histórico) y el nuevo lleva el mismo número
 *   de registro y la firma que esté en uso hoy.
 */

import { useState } from 'react';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  target: { attendeeId: string; nombre: string } | null;
  pending: boolean;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

export function RegenerateCertificateModal({ target, pending, onConfirm, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = async () => {
    setError(null);
    try {
      await onConfirm();
      close();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal open={Boolean(target)} title="Regenerar certificado" onClose={close}>
      <div className="space-y-2 text-sm text-slate-700">
        <p>
          Se va a generar un certificado nuevo para <strong>{target?.nombre}</strong>, con el mismo número de registro y
          la firma que esté en uso hoy.
        </p>
        <Aviso tono="ambar">
          El certificado actual queda como <strong>reemplazado</strong>: su PDF se conserva, pero deja de ser el vigente
          (la consulta por DNI muestra solo el nuevo).
        </Aviso>
      </div>
      {error && (
        <Aviso tono="rojo" className="mt-2" role="alert">
          {error}
        </Aviso>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={close} disabled={pending}>
          Cancelar
        </Button>
        <Button onClick={() => void confirm()} loading={pending}>
          Regenerar
        </Button>
      </div>
    </Modal>
  );
}
