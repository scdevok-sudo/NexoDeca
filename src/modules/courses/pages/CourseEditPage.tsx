/**
 * CourseEditPage.tsx — Armado, publicación, asignación y QR de un curso. Ruta: /cursos/:id (o /cursos/nuevo).
 * PERMISOS: Gerente y Capacitador (RPC de 0037).
 * REGLA DE NEGOCIO: editar un curso lo vuelve borrador; uno ya rendido no se edita, se hace una versión nueva.
 */
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, QrCode, Users } from 'lucide-react';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FileInput } from '../../../components/ui/FileInput';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { LINK_CLASS, buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { getCourse, listTrainingTypes, newCourseVersion, saveCourse, setCourseStatus } from '../api';
import { AssignList } from '../components/AssignList';
import { QrPanel } from '../components/QrPanel';
import { QuestionsEditor } from '../components/QuestionsEditor';
import { ScopePicker } from '../components/ScopePicker';
import { CURSO_VACIO, courseSchema, type CourseForm } from '../schemas';
import type { Course } from '../types';

const CARD = 'space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-card md:p-6';

export function CourseEditPage() {
  const { id = '' } = useParams();
  const nuevo = id === 'nuevo';
  const data = useQuery({ queryKey: ['courses', id], queryFn: () => getCourse(id), enabled: !nuevo });

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <Link to="/cursos" className={LINK_CLASS + ' inline-flex items-center gap-1 text-sm'}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Cursos online
      </Link>
      {nuevo ? (
        <Formulario key="nuevo" course={null} initial={CURSO_VACIO} />
      ) : data.isLoading ? (
        <EmptyState tone="loading" title="Cargando…" />
      ) : data.isError || !data.data ? (
        <EmptyState tone="error" title="No se pudo cargar el curso" description={errorMessage(data.error)} />
      ) : (
        <Formulario
          key={`${data.data.course.id}-${data.dataUpdatedAt}`}
          course={data.data.course}
          initial={toForm(data.data.course, data.data.preguntas)}
        />
      )}
    </section>
  );
}

const toForm = (c: Course, preguntas: CourseForm['preguntas']): CourseForm => ({
  titulo: c.titulo,
  descripcion: c.descripcion ?? '',
  categoria: c.categoria ?? '',
  tipo: c.training_topics?.tipo ?? '',
  puesto_ids: c.training_topics?.training_topic_positions.map((x) => x.position_id) ?? [],
  vigencia_meses: String(c.training_topics?.periodicidad_meses ?? ''),
  duracion_horas: String(c.duracion_horas),
  puntaje_minimo: c.puntaje_minimo,
  intentos_max: c.intentos_max,
  autoasignable: c.autoasignable,
  material_url: c.material_url ?? '',
  material_path: c.material_path ?? '',
  material_nombre: c.material_nombre ?? '',
  nota_revision: c.nota_revision ?? '',
  preguntas,
});

function Formulario({ course, initial }: { course: Course | null; initial: CourseForm }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const types = useQuery({ queryKey: ['training-types'], queryFn: listTrainingTypes });
  const [v, setV] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [revisadas, setRevisadas] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [modal, setModal] = useState<'asignar' | 'qr' | null>(null);

  const change = (patch: Partial<CourseForm>) => {
    setV({ ...v, ...patch });
    setDirty(true);
  };
  // 'topics': el plan y el formulario de dictado toman los cursos de ahí.
  const refrescar = () => Promise.all([qc.invalidateQueries({ queryKey: ['courses'] }), qc.invalidateQueries({ queryKey: ['topics'] })]);

  const save = useMutation({
    mutationFn: () => saveCourse(course?.id ?? null, v, file),
    onSuccess: async (id) => {
      await refrescar();
      navigate(`/cursos/${id}`, { replace: true });
    },
  });
  const status = useMutation({
    mutationFn: (estado: Course['estado']) => setCourseStatus(course!.id, estado, revisadas),
    onSuccess: refrescar,
  });
  const version = useMutation({
    mutationFn: () => newCourseVersion(course!.id),
    onSuccess: async (id) => {
      await refrescar();
      navigate(`/cursos/${id}`);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = courseSchema.safeParse(v);
    setInvalid(result.success ? null : result.error.issues[0].message);
    if (result.success) save.mutate();
  };
  const publicado = course?.estado === 'publicado';
  const error = invalid ?? [save, status, version].find((m) => m.isError)?.error;

  return (
    <>
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <h1 className="text-xl font-semibold text-slate-900">
          {course ? `${course.titulo}${course.version > 1 ? ` (v${course.version})` : ''}` : 'Nuevo curso'}
        </h1>
        {course && (
          <div className="flex flex-wrap gap-2">
            {publicado && (
              <Button onClick={() => setModal('asignar')}>
                <Users className="h-4 w-4" aria-hidden="true" />
                Asignar
              </Button>
            )}
            <Button variant="secondary" onClick={() => setModal('qr')}>
              <QrCode className="h-4 w-4" aria-hidden="true" />
              Código QR
            </Button>
            <Button variant="secondary" onClick={() => version.mutate()} loading={version.isPending}>
              Nueva versión
            </Button>
          </div>
        )}
      </div>

      {course?.estado === 'borrador' && (
        <Aviso titulo={course.nota_revision ? 'Pendiente de revisión: no se puede rendir' : 'Borrador: todavía no se puede rendir'}>
          {course.nota_revision}
        </Aviso>
      )}
      {publicado && <Aviso tono="verde">Publicado. Si guardás cambios vuelve a borrador hasta publicarlo de nuevo.</Aviso>}

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className={CARD}>
          <Input label="Nombre del curso" maxLength={160} value={v.titulo} onChange={(e) => change({ titulo: e.target.value })} />
          <label className="block text-sm">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Descripción</span>
            <textarea
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500"
              rows={3}
              maxLength={2000}
              value={v.descripcion}
              onChange={(e) => change({ descripcion: e.target.value })}
            />
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Categoría" maxLength={60} value={v.categoria} onChange={(e) => change({ categoria: e.target.value })} />
            <Input
              label="Duración (horas)"
              type="number"
              min="0.25"
              step="0.25"
              value={v.duracion_horas}
              onChange={(e) => change({ duracion_horas: e.target.value })}
            />
            <Select
              label="Tipo de capacitación"
              value={v.tipo}
              onChange={(e) => change({ tipo: e.target.value })}
              error={types.isError ? 'No se pudieron cargar los tipos' : undefined}
              options={[{ value: '', label: 'Elegí el tipo' }].concat(
                (types.data ?? [])
                  .filter((t) => t.activo || t.codigo === v.tipo)
                  .map((t) => ({ value: t.codigo, label: t.nombre })),
              )}
            />
            <Input
              label="Vigencia (meses, vacío = no vence)"
              inputMode="numeric"
              value={v.vigencia_meses}
              onChange={(e) => change({ vigencia_meses: e.target.value })}
            />
            <Input
              label="Puntaje mínimo (%)"
              type="number"
              min="1"
              max="100"
              value={v.puntaje_minimo}
              onChange={(e) => change({ puntaje_minimo: Number(e.target.value) })}
            />
            <Input
              label="Intentos permitidos"
              type="number"
              min="1"
              max="20"
              value={v.intentos_max}
              onChange={(e) => change({ intentos_max: Number(e.target.value) })}
            />
          </div>
          <ScopePicker value={v.puesto_ids} onChange={(puesto_ids) => change({ puesto_ids })} />
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0"
              checked={v.autoasignable}
              onChange={(e) => change({ autoasignable: e.target.checked })}
            />
            Quien escanee el QR e ingrese con su cuenta puede hacerlo sin asignación previa (boletines)
          </label>
        </div>

        <div className={CARD}>
          <h2 className="font-semibold text-slate-900">Material</h2>
          <Input
            label="Enlace (Drive, YouTube…)"
            type="url"
            placeholder="https://"
            value={v.material_url}
            onChange={(e) => change({ material_url: e.target.value })}
          />
          <FileInput
            label="Archivo (hasta 50 MB)"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.mp4,.webm"
            file={file}
            onChange={(f) => {
              setFile(f);
              setDirty(true);
            }}
            hint={v.material_nombre ? `Cargado: ${v.material_nombre}` : 'PDF, Word, PowerPoint, imagen o video (MP4/WebM)'}
          />
        </div>

        <div className={CARD}>
          <QuestionsEditor preguntas={v.preguntas} onChange={(preguntas) => change({ preguntas })} />
        </div>

        {error ? <Aviso tono="rojo">{typeof error === 'string' ? error : errorMessage(error)}</Aviso> : null}
        <Button type="submit" loading={save.isPending} disabled={Boolean(course) && !dirty}>
          Guardar como borrador
        </Button>
      </form>

      {course && !publicado && (
        <div className={CARD}>
          <h2 className="font-semibold text-slate-900">Publicar</h2>
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 shrink-0" checked={revisadas} onChange={(e) => setRevisadas(e.target.checked)} />
            Revisé que la respuesta marcada como correcta en cada pregunta es la correcta
          </label>
          <Button disabled={!revisadas || dirty} loading={status.isPending} onClick={() => status.mutate('publicado')}>
            Publicar curso
          </Button>
          {dirty && <p className="text-xs text-slate-500">Primero guardá los cambios.</p>}
        </div>
      )}
      {publicado && (
        <button type="button" className={buttonClass('secondary')} onClick={() => status.mutate('archivado')}>
          Archivar curso
        </button>
      )}

      <Modal open={modal === 'asignar'} title="Asignar el curso" onClose={() => setModal(null)}>
        {course && <AssignList courseId={course.id} onDone={() => setModal(null)} />}
      </Modal>
      <Modal open={modal === 'qr'} title="Código QR del curso" onClose={() => setModal(null)}>
        {course && <QrPanel courseId={course.id} titulo={course.titulo} publicado={publicado} />}
      </Modal>
    </>
  );
}
