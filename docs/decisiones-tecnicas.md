# Decisiones técnicas — SGI Deca (Fase 1)

## Generación de PDF

- **Certificados (módulo 7):** `pdf-lib` corriendo en una Edge Function. Layout de una sola página, sin dependencias
  pesadas y sin servicio externo de render.
- **Reporte mensual YPF (módulo 9):** `.xlsx` con `exceljs` en vez de PDF. Es tabular y potencialmente multi-página:
  `pdf-lib` no arma tablas ni paginación solo, y Excel le sirve más a Juan para filtrar antes de entregárselo a YPF.

## Fase 2 habilitada (2026-12-08)

- El anticipo de Fase 2 entró: se levanta la regla "no construyas Fase 2" (CLAUDE.md #7). Multi-cliente sigue fuera.
