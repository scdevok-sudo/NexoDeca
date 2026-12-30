/**
 * ops-report/build.ts — Arma el PDF de OPS (A4 vertical, una ficha por observación, paginado).
 * Mismo encabezado y helpers que certificados y reporte mensual (_shared).
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';
import { logoDecaPng } from '../_shared/logo-base64.ts';
import { winAnsiSafe } from '../_shared/pdf.ts';

export interface OpRow {
  numero: number;
  fecha: string;
  tipo: 'positiva' | 'negativa';
  estado: string;
  autor_nombre: string;
  observado_nombre: string;
  supervisor_nombre: string | null;
  responsable_nombre: string | null;
  obra: string;
  tarea: string;
  observacion: string;
  accion_inmediata: string | null;
  accion_correctiva: string | null;
  medida_preventiva: string | null;
  plazo: string | null;
  anulada_at: string | null;
  op_selected_behaviors: { op_behaviors: { nombre: string } | null }[];
  // PostgREST devuelve objeto (relación 1 a 1) o lista según cómo detecte la FK.
  op_signatures: { png: string } | { png: string }[] | null;
}

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;
const AZUL = rgb(0.027, 0.031, 0.396);
const GRIS = rgb(0.4, 0.44, 0.5);
const NEGRO = rgb(0.08, 0.1, 0.15);
const ESTADOS: Record<string, string> = { abierta: 'Abierta', en_seguimiento: 'En seguimiento', cerrada: 'Cerrada' };

const fecha = (iso: string) => iso.split('-').reverse().join('/');

/** Corta el texto en renglones que entren en `ancho`; respeta los saltos de línea y parte palabras largas. */
function wrap(text: string, font: PDFFont, size: number, ancho: number): string[] {
  const out: string[] = [];
  for (const parrafo of winAnsiSafe(text.replace(/\r/g, '').replace(/\t/g, ' ')).split('\n')) {
    let linea = '';
    for (let palabra of parrafo.split(' ')) {
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (font.widthOfTextAtSize(prueba, size) <= ancho) {
        linea = prueba;
        continue;
      }
      if (linea) out.push(linea);
      while (font.widthOfTextAtSize(palabra, size) > ancho) {
        let n = palabra.length - 1;
        while (n > 1 && font.widthOfTextAtSize(palabra.slice(0, n), size) > ancho) n--;
        out.push(palabra.slice(0, n));
        palabra = palabra.slice(n);
      }
      linea = palabra;
    }
    out.push(linea);
  }
  return out;
}

export async function buildOpsPdf(titulo: string, rows: OpRow[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logoBytes = logoDecaPng();
  const logo = logoBytes ? await doc.embedPng(logoBytes) : null;
  const ancho = A4[0] - MARGIN * 2;
  let page: PDFPage;
  let y = 0;

  const nuevaPagina = () => {
    page = doc.addPage(A4);
    y = A4[1] - MARGIN;
    if (logo) {
      const h = 28;
      page.drawImage(logo, { x: MARGIN, y: y - h, width: (logo.width / logo.height) * h, height: h });
    }
    const t = winAnsiSafe(titulo);
    page.drawText(t, { x: A4[0] - MARGIN - bold.widthOfTextAtSize(t, 11), y: y - 18, size: 11, font: bold, color: AZUL });
    y -= 44;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: A4[0] - MARGIN, y }, thickness: 1, color: AZUL });
    y -= 20;
  };
  const espacio = (h: number) => {
    if (y - h < MARGIN) nuevaPagina();
  };
  const campo = (label: string, valor: string | null) => {
    const lineas = wrap(valor || '-', regular, 10, ancho);
    espacio(26);
    page.drawText(winAnsiSafe(label.toUpperCase()), { x: MARGIN, y, size: 7.5, font: bold, color: GRIS });
    y -= 12;
    for (const l of lineas) {
      espacio(13);
      page.drawText(l, { x: MARGIN, y, size: 10, font: regular, color: NEGRO });
      y -= 13;
    }
    y -= 5;
  };

  nuevaPagina();
  for (const [i, op] of rows.entries()) {
    if (i > 0) espacio(200);
    const encabezado = `OPS N.º ${op.numero} · ${fecha(op.fecha)} · ${op.tipo === 'positiva' ? 'Positiva' : 'Negativa'} · ${
      op.anulada_at ? 'ANULADA' : ESTADOS[op.estado] ?? op.estado
    }`;
    page!.drawText(winAnsiSafe(encabezado), { x: MARGIN, y, size: 12, font: bold, color: AZUL });
    y -= 20;
    campo('Obra / proyecto', op.obra);
    campo('Tarea', op.tarea);
    campo('Persona observada', op.observado_nombre);
    campo('Cargó la observación', op.autor_nombre);
    if (op.supervisor_nombre) campo('Supervisor a cargo', op.supervisor_nombre);
    campo('Conductas', op.op_selected_behaviors.map((c) => c.op_behaviors?.nombre).filter(Boolean).join(' · '));
    campo('Observación', op.observacion);
    campo('Acción correctiva inmediata', op.accion_inmediata);
    // Ya no se pide en el alta (reunión 29/12): solo se imprime en las OPS que la tienen cargada.
    if (op.accion_correctiva) campo('Acción correctiva', op.accion_correctiva);
    campo('Medida preventiva', op.medida_preventiva);
    campo(
      'Responsable y plazo',
      [op.responsable_nombre, op.plazo ? `hasta ${fecha(op.plazo)}` : null].filter(Boolean).join(' · ') || null,
    );

    const firma = Array.isArray(op.op_signatures) ? op.op_signatures[0] : op.op_signatures;
    espacio(70);
    page!.drawText('FIRMA DE LA PERSONA OBSERVADA', { x: MARGIN, y, size: 7.5, font: bold, color: GRIS });
    y -= 8;
    let dibujada = false;
    if (firma) {
      try {
        const img = await doc.embedPng(firma.png);
        const escala = Math.min(150 / img.width, 48 / img.height);
        page!.drawImage(img, { x: MARGIN, y: y - img.height * escala, width: img.width * escala, height: img.height * escala });
        dibujada = true;
      } catch {
        // Imagen ilegible: se informa abajo en vez de romper el reporte.
      }
    }
    if (!dibujada) {
      page!.drawText(firma ? 'Firma registrada (no se pudo dibujar)' : 'Pendiente de firma', {
        x: MARGIN,
        y: y - 14,
        size: 10,
        font: regular,
        color: GRIS,
      });
    }
    y -= 60;
    page!.drawLine({ start: { x: MARGIN, y }, end: { x: A4[0] - MARGIN, y }, thickness: 0.5, color: GRIS });
    y -= 22;
  }
  return await doc.save();
}
