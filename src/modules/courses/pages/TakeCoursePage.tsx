/**
 * TakeCoursePage.tsx — Hacer un curso. Ruta: /mis-cursos/curso/:courseId (a donde lleva el QR).
 * REGLA DE NEGOCIO: la evaluación queda bloqueada hasta confirmar la lectura del material (lo impone la base).
 */
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, ExternalLink, Lock } from 'lucide-react';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { LINK_CLASS, buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { certificateUrl, confirmReading, examQuestions, materialInlineUrl, materialUrl, myCourses, openCourse, submitExam } from '../api';
import { EstadoBadge, fecha } from '../components/EstadoBadge';
import type { ExamResult, MyCourse } from '../types';

const CARD = 'space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card md:p-6';

export function TakeCoursePage() {
  const { courseId = '' } = useParams();
  // open_course da de alta la asignación si el curso es de acceso libre (entrada por QR).
  const curso = useQuery({
    queryKey: ['my-courses', courseId],
    queryFn: async () => {
      await openCourse(courseId);
      return (await myCourses()).find((c) => c.course_id === courseId) ?? null;
    },
  });

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <Link to="/mis-cursos" className={LINK_CLASS + ' inline-flex items-center gap-1 text-sm'}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Mis cursos
      </Link>
      {curso.isLoading ? (
        <EmptyState tone="loading" title="Cargando…" />
      ) : curso.isError ? (
        <EmptyState tone="error" title="No se pudo abrir el curso" description={errorMessage(curso.error)} />
      ) : !curso.data ? (
        <EmptyState title="No tenés este curso asignado" description="Pedí que te lo asignen y volvé a escanear el código." />
      ) : (
        <Curso c={curso.data} />
      )}
    </section>
  );
}

const EXT_VIDEO = /\.(mp4|webm)$/i;
const EXT_IMAGEN = /\.(png|jpe?g)$/i;
const EXT_PDF = /\.pdf$/i;

/** Muestra el material subido directo en la pantalla: video con reproductor, imagen, y el PDF en una pestaña. */
function MaterialEnPantalla({ path, nombre }: { path: string; nombre: string | null }) {
  const esVideo = EXT_VIDEO.test(nombre ?? path);
  const esImagen = EXT_IMAGEN.test(nombre ?? path);
  const url = useQuery({
    queryKey: ['material-url', path],
    queryFn: () => materialInlineUrl(path),
    enabled: esVideo || esImagen,
    staleTime: 50 * 60 * 1000,
  });
  if (!esVideo && !esImagen) return null;
  if (url.isLoading) return <EmptyState tone="loading" title="Cargando el material…" />;
  if (url.isError || !url.data) return <Aviso tono="rojo">{errorMessage(url.error)}</Aviso>;
  return esVideo ? (
    <video controls playsInline preload="metadata" controlsList="nodownload" src={url.data} className="w-full rounded-md bg-black">
      Tu navegador no puede reproducir este video: descargalo con el botón de abajo.
    </video>
  ) : (
    <img src={url.data} alt={nombre ?? 'Material del curso'} className="max-h-[32rem] w-full rounded-md border border-slate-200 object-contain" />
  );
}

function Curso({ c }: { c: MyCourse }) {
  const qc = useQueryClient();
  const refrescar = () => qc.invalidateQueries({ queryKey: ['my-courses'] });
  const [leido, setLeido] = useState(false);
  const [resultado, setResultado] = useState<ExamResult | null>(null);

  const material = useMutation({
    mutationFn: async (verEnPantalla: boolean) => {
      if (verEnPantalla) window.open(await materialInlineUrl(c.material_path!), '_blank', 'noopener,noreferrer');
      else window.location.assign(await materialUrl(c.material_path!, c.material_nombre));
    },
  });
  const confirmar = useMutation({ mutationFn: () => confirmReading(c.assignment_id), onSuccess: refrescar });
  const certificado = useMutation({
    mutationFn: async () => {
      window.location.assign(await certificateUrl(c.assignment_id));
    },
  });
  const puedeRendir = c.disponible && c.estado === 'pendiente';
  const esVideo = EXT_VIDEO.test(c.material_nombre ?? c.material_path ?? '');
  const verbo = esVideo ? 'Vi el video completo' : 'Leí el material completo';

  return (
    <>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold text-slate-900">{c.titulo}</h1>
        <EstadoBadge estado={c.estado} />
        {c.descripcion && <p className="whitespace-pre-line text-sm text-slate-600">{c.descripcion}</p>}
        <p className="text-xs text-slate-500">
          Se aprueba con {c.puntaje_minimo} % · intentos usados: {c.intentos} de {c.intentos_max}
        </p>
      </div>

      {resultado && (
        <Aviso tono={resultado.aprobado ? 'verde' : 'rojo'} titulo={resultado.aprobado ? '¡Aprobaste!' : 'No aprobaste'}>
          Sacaste {resultado.puntaje} %.
          {!resultado.aprobado &&
            (resultado.intentos_restantes > 0
              ? ` Te quedan ${resultado.intentos_restantes} intento(s).`
              : ' No te quedan intentos: pedí que te lo asignen de nuevo.')}
        </Aviso>
      )}

      {c.aprobado_el && (
        <div className={CARD}>
          <p className="text-sm text-slate-700">
            Aprobado el {fecha(c.aprobado_el)} con {c.puntaje} %.{c.vence_el ? ` Vigente hasta el ${fecha(c.vence_el)}.` : ''}
          </p>
          <Button onClick={() => certificado.mutate()} loading={certificado.isPending}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar certificado
          </Button>
          {certificado.isError && <Aviso tono="rojo">{errorMessage(certificado.error)}</Aviso>}
        </div>
      )}

      {c.disponible && (
        <div className={CARD}>
          <h2 className="font-semibold text-slate-900">1. Material</h2>
          {c.material_path && <MaterialEnPantalla path={c.material_path} nombre={c.material_nombre} />}
          <div className="flex flex-col gap-2 sm:flex-row">
            {c.material_url && (
              <a href={c.material_url} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Abrir el enlace
              </a>
            )}
            {c.material_path && EXT_PDF.test(c.material_nombre ?? c.material_path) && (
              <Button variant="secondary" onClick={() => material.mutate(true)} loading={material.isPending}>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Ver en pantalla
              </Button>
            )}
            {c.material_path && (
              <Button variant="secondary" onClick={() => material.mutate(false)} loading={material.isPending}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Descargar {c.material_nombre}
              </Button>
            )}
          </div>
          {material.isError && <Aviso tono="rojo">{errorMessage(material.error)}</Aviso>}
          {c.material_leido ? (
            <p className="text-sm text-emerald-700">{esVideo ? 'Confirmaste que viste el video.' : 'Confirmaste la lectura del material.'}</p>
          ) : (
            puedeRendir && (
              <>
                <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-4 w-4" checked={leido} onChange={(e) => setLeido(e.target.checked)} />
                  {verbo}
                </label>
                <Button disabled={!leido} loading={confirmar.isPending} onClick={() => confirmar.mutate()}>
                  {esVideo ? 'Confirmar que lo vi' : 'Confirmar lectura'}
                </Button>
                {confirmar.isError && <Aviso tono="rojo">{errorMessage(confirmar.error)}</Aviso>}
              </>
            )
          )}
        </div>
      )}

      {puedeRendir && (
        <div className={CARD}>
          <h2 className="font-semibold text-slate-900">2. Evaluación</h2>
          {c.material_leido ? (
            <Examen
              key={c.intentos}
              assignmentId={c.assignment_id}
              onDone={(r) => {
                setResultado(r);
                window.scrollTo({ top: 0 });
                void refrescar();
              }}
            />
          ) : (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Se habilita cuando confirmes que {esVideo ? 'viste el video' : 'leíste el material'}.
            </p>
          )}
        </div>
      )}
    </>
  );
}

function Examen({ assignmentId, onDone }: { assignmentId: string; onDone: (r: ExamResult) => void }) {
  const [empezado, setEmpezado] = useState(false);
  const [respuestas, setRespuestas] = useState<Record<string, number>>({});
  const preguntas = useQuery({
    queryKey: ['exam', assignmentId],
    queryFn: () => examQuestions(assignmentId),
    enabled: empezado,
  });
  const enviar = useMutation({ mutationFn: () => submitExam(assignmentId, respuestas), onSuccess: onDone });

  if (!empezado) return <Button onClick={() => setEmpezado(true)}>Rendir evaluación</Button>;
  if (preguntas.isLoading) return <EmptyState tone="loading" title="Cargando preguntas…" />;
  if (preguntas.isError) return <Aviso tono="rojo">{errorMessage(preguntas.error)}</Aviso>;
  const faltan = (preguntas.data?.length ?? 0) - Object.keys(respuestas).length;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (faltan === 0) enviar.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      {preguntas.data?.map((q) => (
        <fieldset key={q.id} className="space-y-1">
          <legend className="text-sm font-semibold text-slate-900">
            {q.orden}. {q.enunciado}
          </legend>
          {q.opciones.map((opcion, i) => (
            <label key={i} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="radio"
                name={q.id}
                className="h-4 w-4 shrink-0"
                checked={respuestas[q.id] === i}
                onChange={() => setRespuestas({ ...respuestas, [q.id]: i })}
              />
              {opcion}
            </label>
          ))}
        </fieldset>
      ))}
      {enviar.isError && <Aviso tono="rojo">{errorMessage(enviar.error)}</Aviso>}
      <Button type="submit" className="w-full" disabled={faltan > 0} loading={enviar.isPending}>
        {faltan > 0 ? `Faltan ${faltan} respuesta(s)` : 'Enviar evaluación'}
      </Button>
    </form>
  );
}
