/** Cursos online (F13): cómo se reconoce su capacitación y qué aclara su certificado. */

/** REGLA DE NEGOCIO (Santi, 2026-12-08): texto exacto, en el PDF y en la página de verificación. */
export const LEYENDA_ONLINE = 'Capacitación teórica en línea. No constituye habilitación para operar equipos.';

/** El temario de un curso online lo escribe submit_exam (0037) con este prefijo, y certificado ya no se edita. */
export const esCursoOnline = (temario: string | null | undefined) => temario?.startsWith('Curso online: ') ?? false;
