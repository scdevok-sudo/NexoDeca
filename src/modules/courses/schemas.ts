/**
 * schemas.ts — Validación del armado de un curso. La base repite las reglas (0037).
 * REGLA DE NEGOCIO (D12 sin definir, ajustable): 60 % para aprobar, 3 intentos, hasta 50 preguntas.
 */
import { z } from 'zod';

export const MAX_PREGUNTAS = 50;

export const questionSchema = z
  .object({
    enunciado: z.string().trim().min(1, 'Hay una pregunta sin texto').max(500),
    opciones: z.array(z.string().trim().min(1, 'Hay una opción vacía').max(300)).min(2).max(6),
    correcta: z.number().int().min(0, 'Marcá la respuesta correcta de cada pregunta'),
  })
  .refine((q) => q.correcta < q.opciones.length, 'Marcá la respuesta correcta de cada pregunta');

export const courseSchema = z.object({
  titulo: z.string().trim().min(1, 'Ingresá el nombre del curso').max(150, 'Máximo 150 caracteres'),
  descripcion: z.string().trim().max(2000),
  categoria: z.string().trim().max(60),
  tipo: z.string().min(1, 'Elegí el tipo de capacitación'),
  puesto_ids: z.array(z.string()).min(1, 'Elegí al menos un puesto al que aplique el curso'),
  vigencia_meses: z.string().refine((s) => s === '' || /^[1-9]\d{0,2}$/.test(s), 'La vigencia va en meses (o vacía)'),
  duracion_horas: z.string().refine((s) => Number(s) > 0 && Number(s) <= 24, 'Ingresá la duración en horas (hasta 24)'),
  puntaje_minimo: z.number().int().min(1, 'El puntaje va de 1 a 100').max(100, 'El puntaje va de 1 a 100'),
  intentos_max: z.number().int().min(1, 'Los intentos van de 1 a 20').max(20, 'Los intentos van de 1 a 20'),
  autoasignable: z.boolean(),
  material_url: z
    .string()
    .trim()
    .max(1000)
    .refine((s) => s === '' || /^https:\/\/\S+$/.test(s), 'El enlace tiene que empezar con https://'),
  material_path: z.string(),
  material_nombre: z.string(),
  nota_revision: z.string().max(500),
  preguntas: z.array(questionSchema).max(MAX_PREGUNTAS),
});

export type CourseForm = z.infer<typeof courseSchema>;

export const CURSO_VACIO: CourseForm = {
  titulo: '',
  descripcion: '',
  categoria: '',
  tipo: '',
  puesto_ids: [],
  vigencia_meses: '12',
  duracion_horas: '1',
  puntaje_minimo: 60,
  intentos_max: 3,
  autoasignable: false,
  material_url: '',
  material_path: '',
  material_nombre: '',
  nota_revision: '',
  preguntas: [],
};
