/**
 * api.ts — Cursos online (F13).
 * PERMISOS: RLS y funciones de la base (0037) + Edge Function course-actions. Acá no se decide nada de seguridad.
 */
import { supabase } from '../../lib/supabase';
import { ApiError, fromFunctionsError, fromPostgrestError } from '../../lib/apiError';
import { courseSchema, type CourseForm } from './schemas';
import type { BoardRow, Course, CoursePerson, ExamQuestion, ExamResult, CourseHistoryRow, MyCourse, TrainingType } from './types';

const BUCKET = 'cursos-material';
const MAX_BYTES = 50 * 1024 * 1024;
const TOPIC = 'training_topics(nombre, tipo, periodicidad_meses, training_topic_positions(position_id))';

async function rpc<T>(nombre: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(nombre, args);
  if (error) throw fromPostgrestError(error);
  return data as T;
}

async function action<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('course-actions', { body });
  if (error) throw await fromFunctionsError(error);
  return data as T;
}

export const myCourses = () => rpc<MyCourse[]>('my_courses');
export const openCourse = (courseId: string) => rpc<string | null>('open_course', { p_course_id: courseId });
export const confirmReading = (assignmentId: string) => rpc<void>('confirm_reading', { p_assignment_id: assignmentId });
export const examQuestions = (assignmentId: string) => rpc<ExamQuestion[]>('exam_questions', { p_assignment_id: assignmentId });
export const submitExam = (assignmentId: string, respuestas: Record<string, number>) =>
  action<ExamResult>({ accion: 'rendir', assignmentId, respuestas });
export const certificateUrl = async (assignmentId: string) =>
  (await action<{ url: string }>({ accion: 'certificado', assignmentId })).url;
export const courseQr = (courseId: string) => action<{ url: string; svg: string }>({ accion: 'qr', courseId });

export async function materialUrl(path: string, nombre: string | null): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600, { download: nombre ?? true });
  if (error) throw new ApiError(404, 'No se pudo abrir el material');
  return data.signedUrl;
}

/** Enlace para ver el material en pantalla (video, imagen, PDF) sin descargarlo. Dura una hora: alcanza para ver un video. */
export async function materialInlineUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw new ApiError(404, 'No se pudo abrir el material');
  return data.signedUrl;
}

export async function listCourses(): Promise<Course[]> {
  const { data, error } = await supabase
    .from('courses')
    .select(`*, ${TOPIC}`)
    .order('titulo')
    .order('version', { ascending: false });
  if (error) throw fromPostgrestError(error);
  return data as Course[];
}

export async function getCourse(id: string): Promise<{ course: Course; preguntas: CourseForm['preguntas'] }> {
  const { data, error } = await supabase
    .from('courses')
    .select(`*, ${TOPIC}, course_questions(orden, enunciado, opciones, correcta)`)
    .eq('id', id)
    .order('orden', { referencedTable: 'course_questions' })
    .single();
  if (error) throw fromPostgrestError(error);
  const { course_questions, ...course } = data;
  return {
    course: course as Course,
    preguntas: (course_questions as { enunciado: string; opciones: string[]; correcta: number }[]).map(
      ({ enunciado, opciones, correcta }) => ({ enunciado, opciones, correcta }),
    ),
  };
}

export async function listTrainingTypes(): Promise<TrainingType[]> {
  const { data, error } = await supabase.from('training_types').select('codigo, nombre, obligatorio, activo').order('orden');
  if (error) throw fromPostgrestError(error);
  return data;
}

/** Historial de cursos: todo lo dictado. PERMISOS: ven Gerente y Capacitador; activa/desactiva solo el Gerente (0044). */
export const courseHistory = () => rpc<CourseHistoryRow[]>('course_history');
export const setTopicActive = (topicId: string, activo: boolean) =>
  rpc<void>('set_topic_active', { p_topic_id: topicId, p_activo: activo });

/** Guarda el curso y, si se eligió un archivo, lo sube (la ruta necesita el id del curso). */
export async function saveCourse(id: string | null, form: CourseForm, file: File | null): Promise<string> {
  const parsed = courseSchema.safeParse(form);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  if (file && file.size > MAX_BYTES) {
    throw new ApiError(400, 'El archivo supera los 50 MB: subilo a Drive o YouTube y pegá el enlace');
  }
  const save = (courseId: string | null, data: CourseForm) => rpc<string>('save_course', { p_id: courseId, p: data });
  const saved = await save(id, parsed.data);
  if (!file) return saved;

  const nombre = file.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-120);
  const path = `${saved}/${crypto.randomUUID()}/${nombre}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new ApiError(400, 'El curso se guardó, pero el archivo no se pudo subir (PDF, Word, PowerPoint, imagen o video MP4/WebM)');
  await save(saved, { ...parsed.data, material_path: path, material_nombre: file.name });
  return saved;
}

export const setCourseStatus = (id: string, estado: Course['estado'], revisadas = false) =>
  rpc<void>('set_course_status', { p_id: id, p_estado: estado, p_respuestas_revisadas: revisadas });
export const newCourseVersion = (id: string) => rpc<string>('new_course_version', { p_id: id });
export const coursePeople = (courseId: string) => rpc<CoursePerson[]>('course_people', { p_course_id: courseId });
export const assignCourse = (courseId: string, personIds: string[], fechaLimite: string) =>
  rpc<number>('assign_course', { p_course_id: courseId, p_person_ids: personIds, p_fecha_limite: fechaLimite || null });
export const courseBoard = () => rpc<BoardRow[]>('course_board');
