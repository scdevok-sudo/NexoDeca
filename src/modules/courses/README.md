# Cursos online (F13)

Ficha: `docs/spec-fase2-sgi-alcance-cerrado.md` § F13. Base: `supabase/migrations/0036` y `0037`. Función: `course-actions`.

| Ruta | Quién |
|---|---|
| `/mis-cursos`, `/mis-cursos/curso/:courseId` (destino del QR) | cualquier persona con cuenta |
| `/cursos` (listado y tablero por persona) | Gerente, Capacitador; el tablero también Resp. SyH |
| `/cursos/:id`, `/cursos/nuevo` | Gerente, Capacitador |

- Al aprobar se registra una capacitación común (un asistente) y se emite su certificado: Vencimientos y Reporte
  Mensual la toman como cualquier otra. Consume un número de registro.
- Ajustables por curso (D12 sin definir): 60 % para aprobar, 3 intentos. Tope de 50 preguntas (`schemas.ts` y 0037).
- Material: enlace, o un archivo en Storage (PDF, Word, PowerPoint, imagen, video MP4/WebM, hasta 50 MB). El video y
  la imagen se ven dentro de la pantalla del curso sin descargar; el PDF se abre en otra pestaña.
- Asignación: desde el curso, o desde Personal (casillas + "Asignar curso" para varias personas, o la ficha de una).
- Boletines: curso con el boletín como material, pocas preguntas y "sin asignación previa" + QR.
