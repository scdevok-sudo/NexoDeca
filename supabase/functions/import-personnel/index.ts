/**
 * import-personnel — Importación masiva de personal desde la planilla de Deca.
 * Módulo: M2 · Gestión de Personal (spec §2, POST /personnel/import · formato de la reunión 29/12)
 *
 * POST multipart/form-data, campo "file" (.xlsx o .csv, máx. 1 MB, máx. 2000 filas).
 * Columnas: OBRA | LEGAJO | DNI | NOMBRE Y APELLIDO | CATEGORIA (ver _shared/nomina.ts).
 * Respuesta: { procesados, importados, rechazados: [{ fila, motivo }], puestosCreados: string[], sinCategoria }
 * Errores: 400 archivo con formato inválido · 401 · 403 · 405 · 413 archivo muy grande.
 *
 * PERMISOS: solo Gerente. Los inserts se hacen con el JWT del usuario (RLS aplica), no con la service role.
 * REGLA DE NEGOCIO: el puesto (CATEGORIA) se da de alta solo si no existe. Un puesto inactivo no se reactiva solo:
 *   la fila se rechaza.
 * REGLA DE NEGOCIO: la planilla no trae fecha de ingreso, email ni contrato. La fecha queda en 01/01/1950, que las
 *   pantallas muestran como "A completar"; el email lo carga cada persona en su primer ingreso; el contrato, vacío.
 *   El área arranca en "Operaciones" (default de la base, 0046).
 * REGLA DE NEGOCIO: un DNI que ya existe no se pisa: se informa como rechazado.
 */

import { handleCors } from '../_shared/cors.ts';
import { requireRole } from '../_shared/auth.ts';
import { HttpError, badRequest, errorToResponse, jsonResponse } from '../_shared/errors.ts';
import { log } from '../_shared/logger.ts';
import { readFormDataLimited } from '../_shared/body.ts';
import { decode, detectSeparator, parseCsv } from '../_shared/csv.ts';
import { userClient } from '../_shared/supabase.ts';
import { parseNomina, puestoKey, type PersonaNomina } from '../_shared/nomina.ts';
import { FECHA_INGRESO_MIN } from '../_shared/validation.ts';
import { readXlsx } from './xlsx.ts';

const FN = 'import-personnel';
const MAX_BYTES = 1024 * 1024;
const MAX_ROWS = 2000;
const CHUNK = 200;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const caller = await requireRole(req, ['gerente']);
    if (req.method !== 'POST') throw new HttpError(405, 'Método no permitido');

    // Tope del cuerpo completo (archivo + overhead multipart), cortando el stream: no se confía en Content-Length.
    const form = await readFormDataLimited(req, MAX_BYTES + 64 * 1024);
    const file = form.get('file');
    if (!(file instanceof File)) throw badRequest('Falta el archivo (campo "file")');
    const nombreArchivo = file.name.toLowerCase();
    if (!nombreArchivo.endsWith('.xlsx') && !nombreArchivo.endsWith('.csv')) {
      throw badRequest('El archivo tiene que ser .xlsx o .csv');
    }
    if (file.size === 0) throw badRequest('El archivo está vacío');
    if (file.size > MAX_BYTES) throw new HttpError(413, 'El archivo supera 1 MB');

    const bytes = await file.arrayBuffer();
    let rows;
    if (nombreArchivo.endsWith('.xlsx')) rows = await readXlsx(bytes, MAX_ROWS);
    else {
      const text = decode(new Uint8Array(bytes));
      rows = parseCsv(text, detectSeparator(text));
    }
    const { personas, rechazados, procesados } = parseNomina(rows);
    if (!procesados) throw badRequest('La planilla no tiene filas con datos');
    if (procesados > MAX_ROWS) throw badRequest(`Máximo ${MAX_ROWS} filas por archivo`);

    const db = userClient(caller.jwt);

    // DNIs que ya existen en la base: se informan y no generan puestos nuevos.
    const existing = new Set<string>();
    for (let i = 0; i < personas.length; i += 300) {
      const dnis = personas.slice(i, i + 300).map((c) => c.dni);
      const { data, error } = await db.from('personnel').select('dni').in('dni', dnis);
      if (error) throw new HttpError(500, 'No se pudo verificar los DNI existentes');
      for (const r of data ?? []) existing.add(r.dni);
    }
    const nuevas = personas.filter((p) => {
      if (!existing.has(p.dni)) return true;
      rechazados.push({ fila: p.fila, motivo: 'ya existe una persona con ese DNI' });
      return false;
    });

    // Puestos: nombre normalizado → { id, activo }.
    const { data: positions, error: posError } = await db.from('positions').select('id, nombre, activo');
    if (posError) throw new HttpError(500, 'No se pudieron leer los puestos');
    const porNombre = new Map<string, { id: string; activo: boolean }>();
    for (const p of positions ?? []) porNombre.set(puestoKey(p.nombre), { id: p.id, activo: p.activo });

    const faltantes = new Map<string, string>();
    for (const p of nuevas) {
      const key = puestoKey(p.puesto);
      if (!porNombre.has(key) && !faltantes.has(key)) faltantes.set(key, p.puesto);
    }
    const puestosCreados: string[] = [];
    for (const [key, nombre] of faltantes) {
      const { data, error } = await db.from('positions').insert({ nombre }).select('id').single();
      if (error) {
        if (error.code === '42501') throw new HttpError(403, 'No tenés permiso para crear puestos');
        throw new HttpError(500, `No se pudo crear el puesto "${nombre}"`);
      }
      porNombre.set(key, { id: data.id, activo: true });
      puestosCreados.push(nombre);
    }

    const toInsert: { persona: PersonaNomina; row: Record<string, string> }[] = [];
    for (const persona of nuevas) {
      const puesto = porNombre.get(puestoKey(persona.puesto))!;
      if (!puesto.activo) {
        rechazados.push({ fila: persona.fila, motivo: `el puesto "${persona.puesto}" está inactivo` });
        continue;
      }
      const { dni, nombre, apellido } = persona;
      toInsert.push({ persona, row: { dni, nombre, apellido, position_id: puesto.id, fecha_ingreso: FECHA_INGRESO_MIN } });
    }

    let importados = 0;
    let sinCategoria = 0;
    const ok = (p: PersonaNomina) => {
      importados++;
      if (p.sinCategoria) sinCategoria++;
    };
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const chunk = toInsert.slice(i, i + CHUNK);
      const { error } = await db.from('personnel').insert(chunk.map((c) => c.row));
      if (!error) {
        chunk.forEach((c) => ok(c.persona));
        continue;
      }
      // Si el lote falla (ej. alguien cargó un DNI en paralelo), se reintenta fila por fila para informar el motivo.
      for (const { persona, row } of chunk) {
        const { error: rowError } = await db.from('personnel').insert(row);
        if (!rowError) ok(persona);
        else if (rowError.code === '23505') rechazados.push({ fila: persona.fila, motivo: 'ya existe una persona con ese DNI' });
        else if (rowError.code === 'P0001') rechazados.push({ fila: persona.fila, motivo: rowError.message });
        else if (rowError.code === '42501') throw new HttpError(403, 'No tenés permiso para importar personal');
        else rechazados.push({ fila: persona.fila, motivo: 'no se pudo guardar' });
      }
    }

    rechazados.sort((a, b) => a.fila - b.fila);
    // Sin datos personales en los logs: solo conteos.
    log(FN, 'info', 'importación terminada', { by: caller.id, procesados, importados, rechazados: rechazados.length });
    return jsonResponse(200, { procesados, importados, rechazados, puestosCreados, sinCategoria });
  } catch (err) {
    if (!(err instanceof HttpError)) log(FN, 'error', 'error inesperado', { error: String(err) });
    return errorToResponse(err);
  }
});
