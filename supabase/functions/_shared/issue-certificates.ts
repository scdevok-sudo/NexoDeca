/**
 * _shared/issue-certificates.ts — Genera y registra los certificados de una capacitación.
 * La usan generate-certificates (cierre manual, M7) y course-actions (aprobación de un curso online, F13).
 *
 * PERMISOS: no verifica a quien llama: eso lo hace cada función antes.
 * REGLA DE NEGOCIO: el PDF es inmutable; NUNCA sobrescribir un archivo existente (auditoría YPF).
 */

import { HttpError, badRequest, conflict, notFound } from './errors.ts';
import { log } from './logger.ts';
import { adminClient } from './supabase.ts';
import { addMonths, buildPdf, hoyAr, loadShared } from './certificate-pdf.ts';
import { esCursoOnline } from './curso-online.ts';

const BUCKET = 'certificados-pdf';

interface TrainingRow {
  id: string;
  numero_registro: number;
  fecha_dictado: string;
  duracion_real: number;
  temario: string | null;
  estado: 'activa' | 'anulada';
  tiene_certificados: boolean;
  training_topics: { nombre: string; periodicidad_meses: number | null } | null;
  profiles: { nombre: string } | null;
  training_attendees: {
    id: string;
    resultado: 'aprobado' | 'no_aprobado';
    personnel: { dni: string; nombre: string; apellido: string; positions: { nombre: string } | null } | null;
  }[];
}

/** Devuelve cuántos certificados se generaron. */
export async function emitirCertificados(trainingId: string, fn: string): Promise<number> {
  const admin = adminClient();
  const subidos: string[] = [];
  try {
    const { data, error } = await admin
      .from('trainings')
      .select(
        'id, numero_registro, fecha_dictado, duracion_real, temario, estado, tiene_certificados, ' +
          'training_topics(nombre, periodicidad_meses), profiles(nombre), ' +
          'training_attendees(id, resultado, personnel(dni, nombre, apellido, positions(nombre)))',
      )
      .eq('id', trainingId)
      .maybeSingle();
    if (error) throw new HttpError(500, 'No se pudo leer la capacitación');
    const t = data as unknown as TrainingRow | null;

    if (!t) throw notFound('La capacitación no existe');
    if (t.estado === 'anulada') throw conflict('La capacitación está anulada: no se generan certificados');
    if (t.tiene_certificados) throw conflict('La capacitación ya tiene certificados generados');

    const aprobados = t.training_attendees.filter((a) => a.resultado === 'aprobado' && a.personnel);
    if (aprobados.length === 0) throw badRequest('No hay asistentes aprobados: no hay certificados para generar');

    const emitido = hoyAr();
    const shared = await loadShared(admin, fn);
    const periodicidad = t.training_topics?.periodicidad_meses ?? null;

    const items: { id: string; attendee_id: string; storage_path: string; signature_id: string | null }[] = [];
    for (const a of aprobados) {
      const p = a.personnel!;
      // El id se define acá (y no en la base) porque el QR del PDF tiene que apuntar a él.
      const certId = crypto.randomUUID();
      const pdf = await buildPdf(
        {
          id: certId,
          nombreCompleto: `${p.nombre} ${p.apellido}`,
          dni: p.dni,
          puesto: p.positions?.nombre ?? null,
          tema: t.training_topics?.nombre ?? 'Capacitación',
          fecha: t.fecha_dictado,
          venceEl: periodicidad ? addMonths(t.fecha_dictado, periodicidad) : null,
          vigenciaMeses: periodicidad,
          duracion: Number(t.duracion_real),
          capacitador: t.profiles?.nombre ?? '—',
          nroRegistro: t.numero_registro,
          emitido,
          online: esCursoOnline(t.temario),
        },
        shared,
      );
      // Nombre único por archivo: nunca se pisa un PDF existente (upsert: false además lo impide).
      const path = `${t.numero_registro}/${a.id}/${crypto.randomUUID()}.pdf`;
      const { error: upError } = await admin.storage
        .from(BUCKET)
        .upload(path, pdf, { contentType: 'application/pdf', upsert: false });
      if (upError) throw new HttpError(500, 'No se pudo guardar un certificado');
      subidos.push(path);
      items.push({ id: certId, attendee_id: a.id, storage_path: path, signature_id: shared.signature?.id ?? null });
    }

    const { error: rpcError } = await admin.rpc('finalize_certificates', { p_training_id: t.id, p_items: items });
    if (rpcError) {
      if (rpcError.hint === '409') throw conflict(rpcError.message);
      if (rpcError.hint === '404') throw notFound(rpcError.message);
      throw new HttpError(500, 'No se pudieron registrar los certificados');
    }
    return items.length;
  } catch (err) {
    // Si algo falló después de subir PDFs, no quedaron registrados: se borran para no dejar archivos huérfanos.
    if (subidos.length > 0) {
      const { error: rmError } = await admin.storage.from(BUCKET).remove(subidos);
      if (rmError) log(fn, 'warn', 'no se pudieron borrar PDFs huérfanos', { paths: subidos });
    }
    throw err;
  }
}
