/**
 * CoursesPage.tsx — Cursos online: listado y tablero por persona. Ruta: /cursos.
 * PERMISOS: el listado es de Gerente y Capacitador; el tablero lo ve además el Resp. de Seg. e Higiene.
 */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../auth/useAuth';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Table, type Column } from '../../../components/ui/Table';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { courseBoard, listCourses, listTrainingTypes } from '../api';
import { CourseHistory } from '../components/CourseHistory';
import { EstadoBadge, fecha } from '../components/EstadoBadge';
import type { BoardRow, Course } from '../types';
import { TableSkeleton } from '../../../components/ui/Skeleton';

export function CoursesPage() {
  const { user } = useAuth();
  const gestiona = user?.rol === 'gerente' || user?.rol === 'capacitador';
  // La vista va en la URL: /topics (el Catálogo viejo) redirige al historial.
  const [params, setParams] = useSearchParams();
  const pedida = params.get('vista');
  const vista = !gestiona ? 'tablero' : pedida === 'tablero' || pedida === 'historial' ? pedida : 'cursos';
  const setVista = (v: string) => setParams(v === 'cursos' ? {} : { vista: v }, { replace: true });

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="text-xl font-semibold text-slate-900">{gestiona ? 'Cursos online' : 'Cursos online (solo consulta)'}</h1>
        {gestiona && (
          <div className="flex flex-wrap gap-2">
            <Button aria-pressed={vista === 'cursos'} variant={vista === 'cursos' ? 'tonal' : 'secondary'} onClick={() => setVista('cursos')}>
              Cursos
            </Button>
            <Button aria-pressed={vista === 'tablero'} variant={vista === 'tablero' ? 'tonal' : 'secondary'} onClick={() => setVista('tablero')}>
              Tablero por persona
            </Button>
            <Button aria-pressed={vista === 'historial'} variant={vista === 'historial' ? 'tonal' : 'secondary'} onClick={() => setVista('historial')}>
              Historial de cursos
            </Button>
            <Link to="/cursos/nuevo" className={buttonClass('primary')}>
              Nuevo curso
            </Link>
          </div>
        )}
      </div>
      {vista === 'cursos' ? <Cursos /> : vista === 'tablero' ? <Tablero /> : <CourseHistory />}
    </section>
  );
}

const ESTADO_CURSO = { borrador: 'warning', publicado: 'success', archivado: 'neutral' } as const;

function Cursos() {
  const list = useQuery({ queryKey: ['courses'], queryFn: listCourses });
  const types = useQuery({ queryKey: ['training-types'], queryFn: listTrainingTypes });
  const columns: Column<Course>[] = [
    { header: 'Curso', render: (c) => (c.version > 1 ? `${c.titulo} (v${c.version})` : c.titulo) },
    { header: 'Tipo', render: (c) => types.data?.find((t) => t.codigo === c.training_topics?.tipo)?.nombre ?? '—' },
    { header: 'Puestos', align: 'right', render: (c) => c.training_topics?.training_topic_positions.length ?? 0 },
    { header: 'Categoría', render: (c) => c.categoria ?? '—' },
    {
      header: 'Vigencia',
      render: (c) => (c.training_topics?.periodicidad_meses ? `${c.training_topics.periodicidad_meses} meses` : 'No vence'),
    },
    {
      header: 'Estado',
      render: (c) => (
        <Badge tone={ESTADO_CURSO[c.estado]}>
          {c.estado === 'borrador' && c.nota_revision ? 'Pendiente de revisión' : c.estado}
        </Badge>
      ),
    },
  ];
  if (list.isLoading)
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        <TableSkeleton columns={6} />
      </div>
    );
  if (list.isError) return <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
      <Table
        rows={list.data ?? []}
        rowKey={(c) => c.id}
        columns={columns}
        rowHref={(c) => `/cursos/${c.id}`}
        emptyText="Todavía no hay cursos"
      />
    </div>
  );
}

function Tablero() {
  const board = useQuery({ queryKey: ['course-board'], queryFn: courseBoard });
  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const texto = buscar.trim().toLowerCase();
  const rows = (board.data ?? []).filter(
    (r) => (!estado || r.estado === estado) && (!texto || `${r.nombre} ${r.dni} ${r.curso}`.toLowerCase().includes(texto)),
  );
  const columns: Column<BoardRow>[] = [
    { header: 'Persona', render: (r) => r.nombre },
    { header: 'DNI', mono: true, render: (r) => r.dni },
    { header: 'Curso', render: (r) => r.curso },
    { header: 'Estado', render: (r) => <EstadoBadge estado={r.estado} /> },
    { header: 'Puntaje', align: 'right', render: (r) => (r.puntaje === null ? '—' : `${r.puntaje} %`) },
    {
      header: 'Fecha',
      render: (r) =>
        r.vence_el ? `Vence ${fecha(r.vence_el)}` : r.aprobado_el ? `Aprobó ${fecha(r.aprobado_el)}` : r.fecha_limite ? `Límite ${fecha(r.fecha_limite)}` : '—',
    },
  ];
  if (board.isLoading)
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        <TableSkeleton columns={6} />
      </div>
    );
  if (board.isError) return <EmptyState tone="error" title="No se pudo cargar" description={errorMessage(board.error)} />;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Input label="Buscar persona, DNI o curso" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <Select
          label="Estado"
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          options={[
            { value: '', label: 'Todos' },
            { value: 'pendiente', label: 'Pendiente' },
            { value: 'vencido', label: 'Vencido' },
            { value: 'sin_intentos', label: 'Sin intentos' },
            { value: 'aprobado', label: 'Aprobado' },
          ]}
        />
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        <Table rows={rows} rowKey={(r) => `${r.person_id}-${r.course_id}`} columns={columns} emptyText="Sin asignaciones" />
      </div>
    </div>
  );
}
