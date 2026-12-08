/**
 * certificate-pdf — Armado del PDF de un certificado y recursos compartidos (logo, firma en uso, datos de la empresa).
 * Módulo: M7 · Certificados (spec §7)
 *
 * Lo usan generate-certificates (la tanda completa al cerrar) y regenerate-certificate (un solo asistente), así el
 * PDF sale idéntico en los dos caminos.
 * REGLA DE NEGOCIO: el PDF es inmutable; quien llame a esto sube SIEMPRE a un path nuevo (nunca sobrescribe).
 */

import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFPage, type PDFFont } from 'npm:pdf-lib@1.17.1';
import qrcode from 'npm:qrcode-generator@1.4.4';
import { log } from './logger.ts';
import { adminClient } from './supabase.ts';
import { logoDecaPng } from './logo-base64.ts';
import { winAnsiSafe } from './pdf.ts';

const FN = 'certificate-pdf';
const SIGNATURE_BUCKET = 'firmas-certificados';

export interface Signature {
  /** certificate_signatures.id: se guarda en cada certificado emitido (0029). */
  id: string;
  nombre: string;
  cargo: string;
  matricula: string;
  /** PNG de la firma, si está cargada. */
  imagen: Uint8Array | null;
}

/** Recursos iguales para todos los certificados de una misma corrida. */
export interface Shared {
  logo: Uint8Array | null;
  signature: Signature | null;
  publicAppUrl: string | null;
  cuit: string | null;
  domicilio: string | null;
}

export interface CertData {
  id: string;
  nombreCompleto: string;
  dni: string;
  puesto: string | null;
  tema: string;
  fecha: string;
  /** Vencimiento (AAAA-MM-DD) o null si el tema no vence. */
  venceEl: string | null;
  vigenciaMeses: number | null;
  duracion: number;
  capacitador: string;
  nroRegistro: number;
  emitido: string;
  /** Aprobado como curso online: lleva LEYENDA_ONLINE. */
  online: boolean;
}

/** REGLA DE NEGOCIO (Santi, 2026-12-08): texto exacto para los certificados de cursos online. */
export const LEYENDA_ONLINE = 'Capacitación teórica en línea. No constituye habilitación para operar equipos.';

/** El temario de un curso online lo escribe submit_exam (0037) con este prefijo, y certificado ya no se edita. */
export const esCursoOnline = (temario: string | null) => temario?.startsWith('Curso online: ') ?? false;

/** AAAA-MM-DD → DD/MM/AAAA. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/** 30123456 → 30.123.456 */
function formatDni(dni: string): string {
  return dni.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** AAAA-MM-DD + n meses; si el día no existe en el mes destino queda el último (31/01 + 1 mes = 28/02). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

function drawCentered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = rgb(0.1, 0.1, 0.1)) {
  const safe = winAnsiSafe(text);
  const width = font.widthOfTextAtSize(safe, size);
  page.drawText(safe, { x: (page.getWidth() - width) / 2, y, size, font, color });
}

/** Dibuja el QR como cuadraditos vectoriales (nítido al imprimir, sin imagen). */
function drawQr(page: PDFPage, url: string, x: number, y: number, size: number) {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const cell = size / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.isDark(r, c)) continue;
      // +0.2 de solape para que no queden hilos blancos entre módulos al rasterizar.
      page.drawRectangle({ x: x + c * cell, y: y + size - (r + 1) * cell, width: cell + 0.2, height: cell + 0.2, color: rgb(0, 0, 0) });
    }
  }
}

export async function buildPdf(c: CertData, shared: Shared): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(winAnsiSafe(`Certificado ${c.nroRegistro} - ${c.nombreCompleto}`));
  doc.setAuthor('Deca Electromecánica · Nexoris');
  // A4 apaisado.
  const page = doc.addPage([841.89, 595.28]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const gris = rgb(0.4, 0.4, 0.4);
  const grisClaro = rgb(0.78, 0.8, 0.83);
  // Paleta brand de la demo/UI: marco = brand-800 (#11487d), eyebrow = brand-700 (#185d9e).
  const azul = rgb(0x11 / 255, 0x48 / 255, 0x7d / 255);
  const azulEyebrow = rgb(0x18 / 255, 0x5d / 255, 0x9e / 255);
  const { width, height } = page.getSize();
  const left = 58;
  const right = width - 58;

  // Marco doble en el azul de la marca (como el de la demo): una línea gruesa afuera y una fina adentro.
  page.drawRectangle({ x: 18, y: 18, width: width - 36, height: height - 36, borderColor: azul, borderWidth: 3 });
  page.drawRectangle({ x: 25, y: 25, width: width - 50, height: height - 50, borderColor: azul, borderWidth: 0.75 });

  // Encabezado: logo + (CUIT / domicilio) a la izquierda, "Certificado N.º" a la derecha.
  let logo: PDFImage | null = null;
  if (shared.logo) {
    try {
      logo = await doc.embedPng(shared.logo);
    } catch (e) {
      log(FN, 'warn', 'logo inválido, se usa el encabezado de texto', { error: String(e) });
    }
  }
  const headTop = height - 50;
  let textX = left;
  if (logo) {
    const h = 40;
    const w = (logo.width / logo.height) * h;
    page.drawImage(logo, { x: left, y: headTop - h, width: w, height: h });
    textX = left + w + 14;
  } else {
    page.drawText('DECA ELECTROMECÁNICA S.A.', { x: left, y: headTop - 26, size: 15, font: bold, color: azul });
    textX = left + bold.widthOfTextAtSize('DECA ELECTROMECÁNICA S.A.', 15) + 14;
  }
  const datosEmpresa = [shared.cuit ? `CUIT ${shared.cuit}` : null, shared.domicilio].filter((t): t is string => Boolean(t));
  if (datosEmpresa.length > 0) {
    page.drawLine({ start: { x: textX - 7, y: headTop - 4 }, end: { x: textX - 7, y: headTop - 36 }, thickness: 0.5, color: grisClaro });
    datosEmpresa.forEach((t, i) => page.drawText(winAnsiSafe(t), { x: textX, y: headTop - 16 - i * 13, size: 9, font: regular, color: gris }));
  }
  const rotuloNro = 'CERTIFICADO N.º';
  const nro = String(c.nroRegistro);
  page.drawText(rotuloNro, { x: right - regular.widthOfTextAtSize(rotuloNro, 8), y: headTop - 14, size: 8, font: bold, color: gris });
  page.drawText(nro, { x: right - bold.widthOfTextAtSize(nro, 13), y: headTop - 32, size: 13, font: bold });
  page.drawLine({ start: { x: left, y: headTop - 52 }, end: { x: right, y: headTop - 52 }, thickness: 0.5, color: grisClaro });

  // Cuerpo.
  drawCentered(page, 'CERTIFICADO DE CAPACITACIÓN', height - 163, bold, 13, azulEyebrow);
  drawCentered(page, 'Se certifica que', height - 192, regular, 12, gris);
  drawCentered(page, c.nombreCompleto, height - 227, bold, 27);
  drawCentered(page, `DNI ${formatDni(c.dni)}${c.puesto ? `  ·  ${c.puesto}` : ''}`, height - 249, regular, 12, gris);
  drawCentered(page, 'ha completado y aprobado satisfactoriamente la capacitación', height - 282, regular, 12, gris);
  drawCentered(page, c.tema, height - 312, bold, 20);
  drawCentered(
    page,
    `con una carga horaria de ${c.duracion.toLocaleString('es-AR')} h. Resultado: Aprobado.`,
    height - 334,
    regular,
    12,
    gris,
  );
  drawCentered(page, `Dictada el ${formatDate(c.fecha)} por ${c.capacitador}  ·  Emitido el ${formatDate(c.emitido)}`, height - 358, regular, 10.5);

  if (c.online) drawCentered(page, LEYENDA_ONLINE, height - 386, bold, 11);

  // Pie en tres columnas, como la demo: firma · QR · vigencia.
  const footerTop = 172;
  page.drawLine({ start: { x: left, y: footerTop }, end: { x: right, y: footerTop }, thickness: 0.5, color: grisClaro });

  // Izquierda: firma del Responsable de Seg. e Higiene (línea en blanco si no hay nadie cargado).
  const sigW = 200;
  const sigX1 = left + 20;
  const sigY = 98;
  const sig = shared.signature;
  if (sig?.imagen) {
    try {
      const img = await doc.embedPng(sig.imagen);
      const scale = Math.min(52 / img.height, sigW / img.width);
      const w = img.width * scale;
      page.drawImage(img, { x: sigX1 + (sigW - w) / 2, y: sigY + 3, width: w, height: img.height * scale });
    } catch (e) {
      log(FN, 'warn', 'imagen de firma inválida, la línea queda en blanco', { error: String(e) });
    }
  }
  page.drawLine({ start: { x: sigX1, y: sigY }, end: { x: sigX1 + sigW, y: sigY }, thickness: 0.75, color: rgb(0.35, 0.35, 0.35) });
  const rotulo = sig ? [sig.nombre, sig.cargo, sig.matricula ? `Mat. ${sig.matricula}` : ''].filter(Boolean) : [];
  if (rotulo.length === 0) rotulo.push('Responsable de Seguridad e Higiene');
  rotulo.forEach((t, i) => {
    const safe = winAnsiSafe(t);
    const f = i === 0 && sig ? bold : regular;
    page.drawText(safe, { x: sigX1 + (sigW - f.widthOfTextAtSize(safe, 9)) / 2, y: sigY - 13 - i * 11, size: 9, font: f, color: i === 0 && sig ? rgb(0.1, 0.1, 0.1) : gris });
  });

  // Centro: QR de verificación.
  if (shared.publicAppUrl) {
    const qrSize = 80;
    const qrX = (width - qrSize) / 2;
    // Caja fina alrededor del QR (rounded border slate-200 p-1.5 de la demo).
    page.drawRectangle({ x: qrX - 5, y: 65, width: qrSize + 10, height: qrSize + 10, borderColor: grisClaro, borderWidth: 0.75 });
    drawQr(page, `${shared.publicAppUrl}/certificado/${c.id}`, qrX, 70, qrSize);
    const t = 'VERIFICACIÓN';
    page.drawText(winAnsiSafe(t), { x: (width - regular.widthOfTextAtSize(winAnsiSafe(t), 7.5)) / 2, y: 56, size: 7.5, font: regular, color: gris });
  }

  // Derecha: vigencia (la misma regla que Vencimientos: fecha de dictado + periodicidad del tema).
  const colRightCenter = right - 20 - sigW / 2;
  const centerText = (t: string, y: number, f: PDFFont, size: number, color = rgb(0.1, 0.1, 0.1)) => {
    const safe = winAnsiSafe(t);
    page.drawText(safe, { x: colRightCenter - f.widthOfTextAtSize(safe, size) / 2, y, size, font: f, color });
  };
  centerText('VÁLIDO HASTA', 118, bold, 8, gris);
  if (c.venceEl) {
    centerText(formatDate(c.venceEl), 98, bold, 15);
    if (c.vigenciaMeses) centerText(`Vigencia ${c.vigenciaMeses} ${c.vigenciaMeses === 1 ? 'mes' : 'meses'}`, 82, regular, 9, gris);
  } else {
    centerText('Sin vencimiento', 98, bold, 13);
  }

  return await doc.save();
}

/**
 * Logo embebido como base64 (logo-base64.ts): un PNG leído con Deno.readFile no viaja con el deploy.
 * Si por algún motivo no se puede decodificar, devuelve null y el PDF usa el encabezado de texto.
 */
export function loadLogo(): Uint8Array | null {
  try {
    return logoDecaPng();
  } catch (e) {
    log(FN, 'warn', 'no se pudo decodificar el logo embebido', { error: String(e) });
    return null;
  }
}

/**
 * Firma EN USO (0029: certificate_signatures, la única con en_uso = true y activo). Es la que firma toda esta tanda.
 * Sin ninguna en uso = línea en blanco para firmar a mano (como antes). Los PDF ya emitidos no cambian si después se elige otra.
 */
export async function loadSignature(admin: ReturnType<typeof adminClient>): Promise<Signature | null> {
  const { data } = await admin
    .from('certificate_signatures')
    .select('id, nombre, cargo, matricula, firma_path')
    .eq('en_uso', true)
    .eq('activo', true)
    .maybeSingle();
  const nombre = (data?.nombre ?? '').trim();
  if (!data || !nombre) return null;
  let imagen: Uint8Array | null = null;
  if (data.firma_path) {
    const { data: blob } = await admin.storage.from(SIGNATURE_BUCKET).download(data.firma_path);
    if (blob) imagen = new Uint8Array(await blob.arrayBuffer());
  }
  return { id: data.id, nombre, cargo: (data.cargo ?? '').trim(), matricula: (data.matricula ?? '').trim(), imagen };
}

/** Recursos comunes de una corrida: logo, firma en uso y datos de la empresa (secrets; si falta alguno, se omite del PDF). */
export async function loadShared(admin: ReturnType<typeof adminClient>, fn: string): Promise<Shared> {
  const publicAppUrl = (Deno.env.get('PUBLIC_APP_URL') ?? '').trim().replace(/\/+$/, '') || null;
  if (!publicAppUrl) log(fn, 'warn', 'Falta PUBLIC_APP_URL: los certificados salen sin QR');
  return {
    logo: loadLogo(),
    signature: await loadSignature(admin),
    publicAppUrl,
    cuit: Deno.env.get('EMPRESA_CUIT')?.trim() || null,
    domicilio: Deno.env.get('EMPRESA_DOMICILIO')?.trim() || null,
  };
}

/** Hoy en Buenos Aires (AAAA-MM-DD). */
export function hoyAr(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
}
