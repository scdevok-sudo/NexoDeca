/**
 * import-personnel/xlsx.ts — Pasa un .xlsx a las mismas filas que el parser de CSV.
 */
import ExcelJS from 'npm:exceljs@4.4.0';
import type { CsvRow } from '../_shared/csv.ts';
import { badRequest } from '../_shared/errors.ts';

/** Texto de una celda: números, texto enriquecido y resultado de fórmulas. */
function texto(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'object') return String(v);
  const o = v as { richText?: { text: string }[]; result?: unknown; text?: unknown };
  if (o.richText) return o.richText.map((r) => r.text).join('');
  return texto(o.result ?? o.text);
}

export async function readXlsx(bytes: ArrayBuffer, maxRows: number): Promise<CsvRow[]> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(bytes);
  } catch {
    throw badRequest('No se pudo leer el Excel: ¿es un archivo .xlsx?');
  }
  // La primera hoja que tenga la columna DNI.
  for (const ws of wb.worksheets) {
    const rows: CsvRow[] = [];
    ws.eachRow((row, line) => {
      if (rows.length > maxRows + 20) return;
      const cells: string[] = [];
      for (let c = 1; c <= Math.min(row.cellCount, 50); c++) cells.push(texto(row.getCell(c).value));
      rows.push({ line, cells });
    });
    if (rows.some((r) => r.cells.some((c) => c.trim().toLowerCase() === 'dni'))) return rows;
  }
  throw badRequest('No se encontró ninguna hoja con la columna "DNI"');
}
