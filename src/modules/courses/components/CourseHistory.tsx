/**
 * CourseHistory.tsx — Historial de cursos: todo lo dictado, presencial y online, para trazabilidad (ex Catálogo).
 * PERMISOS: lo ven Gerente y Capacitador; activar o desactivar, solo el Gerente (set_topic_active, 0044).
 * REGLA DE NEGOCIO: nunca se borra: se desactiva. Lo ya dictado se mantiene.
 * TODO(consultar a Santi): validar con Juan si queda como pestaña de Cursos online o como ítem aparte del menú.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Table, type Column } from '../../../components/ui/Table';
import { LINK_CLASS } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { courseHistory, setTopicActive } from '../api';
import type { CourseHistoryRow } from '../types';
import { fecha } from './EstadoBadge';
import { TableSkeleton } from '../../../components/ui/Skeleton';

export function CourseHistory() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['courses', 'history'], queryFn: courseHistory });
  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const toggle = useMutation({
    mutationFn: (r: CourseHistoryRow) => setTopicActive(r.topic_id, !r.activo),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['courses'] }), qc.invalidateQueries({ queryKey: ['topics'] })]),
  });

  const texto = buscar.trim().toLowerCase();
  const rows = (list.data ?? []).filter(
    (r) => (!estado || r.activo === (estado === 'activos')) && (!texto || r.nombre.toLowerCase().includes(texto)),
  );
  const columns: Column<CourseHistoryRow>[] = [
    {
      header: 'Curso',
      render: (r) =>
        r.course_id ? (
          <Link to={`/cursos/${r.course_id}`} className={LINK_CLASS}>
            {r.nombre}
          </Link>
        ) : (
          r.nombre
        ),
    },
    { header: 'Tipo', render: (r) => r.tipo },
    { header: 'Presenciales', align: 'right', render: (r) => r.presenciales },
    { header: 'Online', align: 'right', render: (r) => r.online },
    { header: 'Personas', align: 'right', render: (r) => r.participantes },
    { header: 'Última vez', render: (r) => (r.ultima_fecha ? fecha(r.ultima_fecha) : '—') },
    { header: 'Estado', render: (r) => <Badge tone={r.activo ? 'success' : 'neutral'}>{r.activo ? 'Activo' : 'Inactivo'}</Badge> },
    ...(user?.rol === 'gerente'
      ? [
          {
            header: 'Acciones',
            actions: true,
            render: (r: CourseHistoryRow) => (
              <Button variant="secondary" disabled={toggle.isPending} onClick={() => toggle.mutate(r)}>
                {r.activo ? 'Desactivar' : 'Reactivar'}
              </Button>
            ),
          },
        ]
      : []),
  ];

  if (list.isLoading) return (
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        <TableSkeleton columns={7} />
      </div>
    );
  if (list.isError) return <EmptyState tone="error" title="No se pudo cargar el historial" description={errorMessage(list.error)} />;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Todo lo que se dictó, presencial u online. Un curso inactivo no se puede planificar, dictar ni rendir, y sus
        versiones publicadas se archivan.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <Input label="Buscar curso" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <Select
          label="Estado"
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          options={[
            { value: '', label: 'Todos' },
            { value: 'activos', label: 'Activos' },
            { value: 'inactivos', label: 'Inactivos' },
          ]}
        />
      </div>
      {toggle.isError && <Aviso tono="rojo">{errorMessage(toggle.error)}</Aviso>}
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        <Table rows={rows} rowKey={(r) => r.topic_id} columns={columns} emptyText="Todavía no hay cursos" />
      </div>
    </div>
  );
}
