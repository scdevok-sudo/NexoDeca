# Decisiones técnicas — SGI Deca (Fase 1)

## Generación de PDF

- **Certificados (módulo 7):** `pdf-lib` corriendo en una Edge Function. Layout de una sola página, sin dependencias
  pesadas y sin servicio externo de render.
- **Reporte mensual YPF (módulo 9):** `.xlsx` con `exceljs` en vez de PDF. Es tabular y potencialmente multi-página:
  `pdf-lib` no arma tablas ni paginación solo, y Excel le sirve más a Juan para filtrar antes de entregárselo a YPF.

## Fase 2 habilitada (2026-12-08)

- El anticipo de Fase 2 entró: se levanta la regla "no construyas Fase 2" (CLAUDE.md #7). Multi-cliente sigue fuera.

## Acceso por DNI (F10)

- **Cuenta:** usuario de Supabase Auth con email + contraseña. Si la persona no tiene email, se usa uno interno
  aleatorio (`<uuid>@sin-email.invalid`). La Edge Function `login` traduce DNI → email. Es el camino con menos código
  propio: Auth sigue guardando el hash, las sesiones y la recuperación.
- **Cambio obligatorio y baja:** `auth_role()` devuelve null con contraseña provisoria o persona inactiva, así que
  todas las policies y RPC cortan sin tocarlas una por una.
- **Bloqueo:** 5 fallos por DNI/email o 40 por IP en 15 minutos (`login_attempt`). Rige para lo que pasa por la
  función; el endpoint de Auth sigue teniendo su propio límite.
- **Registro:** `password_events` (alta, cambio, reseteo del Gerente, recuperación por email).
- **Modo desarrollador:** `profiles.is_developer = true` (a mano) + ingreso con email → badge en el header.

## Importación de nómina

- La pantalla propone qué columna es cada campo y el Gerente confirma; se recuerda en el navegador. La Edge Function
  recibe el mapeo como índices y valida igual que antes.
