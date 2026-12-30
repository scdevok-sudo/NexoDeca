# Comunicación y consulta (F12)

Ficha: `docs/spec-fase2-sgi-alcance-cerrado.md` § F12. Base: `supabase/migrations/0039` y `0042`. Ruta: `/comunicaciones`.

- Cualquier usuario carga una sugerencia o un reclamo y ve el estado y la respuesta de lo suyo. No hay cargas anónimas.
- Solo Gerente y Resp. de Seg. e Higiene ven los ingresos y quién los cargó, derivan (mejora / no conformidad / RRHH),
  asignan responsable y responden. Supervisor, Capacitador y Operario no ven los ingresos de nadie.
- El responsable asignado no ve la consulta en el sistema: es un dato del registro (tiene que ser personal activo).
- Confidencialidad frente a RRHH: quién cargó queda solo en la pantalla del Gerente y el Resp. de SyH. Para pasar el
  caso a quien lo recibe hay un botón que copia el texto sin el nombre del autor. No hay RRHH como rol del sistema.
- Fuera de alcance: anónimo, adjuntos, chat entre usuarios, avisos por correo o WhatsApp.

- Cada consulta lleva un Área destino (0047) para filtrar los ingresos; no cambia quién la ve.
