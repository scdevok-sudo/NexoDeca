/**
 * AssignCourseModal.tsx — Asignar un curso publicado a una o varias personas elegidas desde Personal.
 * PERMISOS: Gerente y Capacitador; la RPC assign_course lo verifica y solo asigna a personal activo (0037).
 * REGLA DE NEGOCIO: a quien ya aprobó y sigue vigente no se le reasigna (assign_course lo salta).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { errorMessage } from '../../../lib/apiError';
import { todayISO } from '../../../lib/dates';
import { assignCourse, listCourses } from '../api';

interface Props {
  open: boolean;
  personIds: string[];
  onClose: () => void;
  /** Se llama después de asignar, p. ej. para limpiar la selección. */
  onAssigned?: () => void;
}

export function AssignCourseModal({ open, personIds, onClose, onAssigned }: Props) {
  const qc = useQueryClient();
  const cursos = useQuery({ queryKey: ['courses'], queryFn: listCourses, enabled: open });
  const [courseId, setCourseId] = useState('');
  const [limite, setLimite] = useState('');
  const [hecho, setHecho] = useState<number | null>(null);
  const publicados = (cursos.data ?? []).filter((c) => c.estado === 'publicado');

  const asignar = useMutation({
    mutationFn: () => assignCourse(courseId, personIds, limite),
    onSuccess: async (n) => {
      setHecho(n);
      await Promise.all([qc.invalidateQueries({ queryKey: ['course-people'] }), qc.invalidateQueries({ queryKey: ['course-board'] })]);
      onAssigned?.();
    },
  });
  const cerrar = () => {
    setHecho(null);
    setCourseId('');
    setLimite('');
    asignar.reset();
    onClose();
  };

  return (
    <Modal open={open} title="Asignar curso online" onClose={cerrar}>
      {hecho !== null ? (
        <div className="space-y-4">
          <Aviso tono="verde">
            Se asignó a {hecho} persona{hecho === 1 ? '' : 's'}.
            {hecho < personIds.length && ' El resto ya tenía el curso aprobado y vigente, o está inactiva.'}
          </Aviso>
          <Button className="w-full" onClick={cerrar}>
            Listo
          </Button>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            asignar.mutate();
          }}
        >
          <p className="text-sm text-slate-700">
            {personIds.length} persona{personIds.length === 1 ? '' : 's'} elegida{personIds.length === 1 ? '' : 's'}.
          </p>
          {cursos.isError && <Aviso tono="rojo">{errorMessage(cursos.error)}</Aviso>}
          <Select
            label="Curso (solo publicados)"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            options={[
              { value: '', label: cursos.isLoading ? 'Cargando…' : publicados.length ? 'Elegí un curso' : 'No hay cursos publicados' },
              ...publicados.map((c) => ({ value: c.id, label: c.version > 1 ? `${c.titulo} (v${c.version})` : c.titulo })),
            ]}
          />
          <Input label="Fecha límite (opcional)" type="date" min={todayISO()} value={limite} onChange={(e) => setLimite(e.target.value)} />
          {asignar.isError && <Aviso tono="rojo">{errorMessage(asignar.error)}</Aviso>}
          <Button type="submit" className="w-full" disabled={!courseId || !personIds.length} loading={asignar.isPending}>
            Asignar
          </Button>
        </form>
      )}
    </Modal>
  );
}
