# Prueba contra Supabase real: login, CSV y PDF de OPS

## Antes de empezar: usar un proyecto de PRUEBA

**Atención: la carpeta del repo está enlazada al proyecto real (`sgi-deca`) y el `.env` también apunta ahí.** Antes de
cualquier `db push` o `functions deploy`, enlazar el de prueba (`supabase link --project-ref <ref-de-prueba>`) y pasar
`--project-ref <ref-de-prueba>` en el deploy. Al terminar, tener presente a cuál quedó enlazado.

No probar en el proyecto que va a usar Deca. Lo que se carga no se borra: las personas solo se desactivan y cada OPS de
prueba consume un número correlativo para siempre.

## 1. Base de datos

En este orden: `0031` (sola), `0032`, `0033`, `0034`, `0035`.

- Por SQL Editor: un archivo por ejecución. Un proyecto vacío necesita antes todas las anteriores (desde la primera).
- Por CLI: `supabase link --project-ref <ref-de-prueba>` y `supabase db push`.
- No mezclar los dos métodos en el mismo proyecto: el historial del CLI queda desparejo.

## 2. Edge Functions

```bash
supabase secrets set ALLOWED_ORIGIN=http://localhost:5173 --project-ref <ref-de-prueba>
supabase functions deploy --project-ref <ref-de-prueba>
```

`ALLOWED_ORIGIN` es el origen desde el que se prueba. Sin eso el navegador bloquea todas las funciones.

## 3. Frontend

En `.env`: URL y anon key del proyecto de prueba, y **sin** `VITE_DEV_BYPASS_ROLE`. Después `npm run dev`.

## 4. Primer usuario (Gerente)

Crear el usuario en Authentication → Users, y en SQL Editor:

```sql
insert into public.profiles (id, nombre, rol)
select id, 'Gerente de prueba', 'gerente' from auth.users where email = '<email>'
on conflict (id) do update set rol = 'gerente';
```

## 5. Login

- [ ] Entrar con email y contraseña.
- [ ] Crear los puestos `Capataz` y `Electricista` en Puestos.

## 6. Importación de la nómina

Guardar como `nomina-prueba.csv` (datos ficticios; en producción se sube el .xlsx tal cual). La última fila está mal a
propósito.

```csv
OBRA;LEGAJO;DNI;NOMBRE Y APELLIDO;CATEGORIA
Obra de prueba;1;90000001;Prueba, Ana;Capataz
;2;90000002;Prueba, Bruno;Electricista
;3;90000003;Prueba, Carla;
;4;90000004;Prueba sin coma;Electricista
```

- [ ] Personal → Importar planilla: entran 3 y se rechaza 1 con el motivo.
- [ ] Los puestos que no existían quedan creados; Carla queda con "Sin categoría".
- [ ] La fecha de ingreso se ve "A completar" y el área es "Operaciones".

## 7. Acceso por DNI

- [ ] Personal → Accesos y contraseñas: crear cuenta de Supervisor para 90000001 (anotar la provisoria).
- [ ] Entrar con el DNI: obliga a cambiar la contraseña y después entra.
- [ ] El Supervisor ve solo Procedimientos y OPS.
- [ ] Cinco contraseñas mal seguidas: frena los intentos.
- [ ] Como Gerente, resetear esa contraseña y volver a entrar.

## 8. OPS y PDF

- [ ] Como Supervisor, cargar una OPS negativa sobre 90000002 desde el celular y firmarla.
- [ ] Cargar otra sin firmar: queda "Pendiente de firma".
- [ ] Generar el PDF de la OPS y descargarlo: se abre, tiene la firma y los acentos bien.
- [ ] Generar el reporte del mes.
- [ ] Compartir enlace, abrirlo en una ventana privada: pide ingresar y después muestra la OPS.
- [ ] Entrar como un Supervisor distinto y abrir ese enlace: no muestra la OPS.

## 9. Dashboard

- [ ] Con una cuenta de Responsable de Seg. e Higiene: aparece "Formación obligatoria pendiente".

## Si algo falla

Los errores de las funciones están en Supabase → Edge Functions → nombre de la función → Logs.

Quedan fuera de esta prueba la recuperación por email (necesita SMTP propio) y los certificados.
