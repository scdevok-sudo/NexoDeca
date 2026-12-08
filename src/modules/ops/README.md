# OPS — Observaciones Preventivas de Seguridad (F8)

Fuente: `docs/spec-fase2-sgi-alcance-cerrado.md` (F8) y `docs/reunion-juan-08-dic-ajustes-alcance.md`.

## Reglas
- Cargan: Gerente, Resp. de Seg. e Higiene, Supervisor y Capacitador.
- Ven todas: Gerente y Resp. de Seg. e Higiene. Supervisor y Capacitador, solo las propias.
- Número correlativo sin huecos. El contenido no se edita: cambia el estado, se firma o se anula (Gerente / Resp.).
- La persona observada firma en el dispositivo de quien cargó. Queda "pendiente de firma" hasta entonces.
- Reporte PDF por mes o de una OPS, descargado con sesión; "Compartir enlace" abre la app y pide ingresar.

## Piezas
- Base: `0033_ops.sql` (tablas, RLS, RPC y conductas **de ejemplo**).
- Edge Function: `ops-report`.

## Pendiente
- TODO(consultar a Santi): lista real de conductas y grupos (Juan, D5).
- TODO(consultar a Santi): si la persona observada tiene que poder firmar a distancia (hoy no tiene cuenta).
