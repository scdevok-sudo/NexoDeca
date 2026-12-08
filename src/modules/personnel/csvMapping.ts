/**
 * csvMapping.ts — Mapeo de columnas del CSV de nómina a campos de Personal.
 * REGLA DE NEGOCIO: no se asumen nombres de columna: se sugieren y el Gerente los confirma. Lo elegido se recuerda
 * en este navegador, así el formato de Deca se configura una sola vez.
 * El archivo lo parsea y valida de verdad la Edge Function import-personnel.
 */

export const IMPORT_FIELDS = [
  { key: 'dni', label: 'DNI', required: true, alias: ['dni', 'documento', 'nrodedocumento'] },
  { key: 'nombre', label: 'Nombre', required: true, alias: ['nombre', 'nombres'] },
  { key: 'apellido', label: 'Apellido', required: true, alias: ['apellido', 'apellidos'] },
  { key: 'puesto', label: 'Puesto', required: true, alias: ['puesto', 'cargo', 'categoria', 'funcion'] },
  { key: 'fecha_ingreso', label: 'Fecha de ingreso', required: true, alias: ['fechaingreso', 'fechadeingreso', 'ingreso', 'alta'] },
  { key: 'tipo_contrato', label: 'Tipo de contrato', required: false, alias: ['tipocontrato', 'contrato'] },
  { key: 'email', label: 'Email', required: false, alias: ['email', 'mail', 'correo', 'correoelectronico'] },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]['key'];
/** Índice de columna de cada campo mapeado. */
export type ColumnMapping = Partial<Record<ImportField, number>>;

const STORAGE_KEY = 'sgi-mapeo-nomina';
const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

/** Encabezados de la primera línea (separador ";" o ",", con comillas dobles). */
export async function readHeaders(file: File): Promise<string[]> {
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  // TextDecoder ya descarta el BOM.
  const line = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = line.split(';').length > line.split(',').length ? ';' : ',';
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') cell += line[++i];
      else quoted = !quoted;
    } else if (ch === sep && !quoted) {
      cells.push(cell.trim());
      cell = '';
    } else cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

/** Primero lo que se usó la última vez; después, por parecido de nombre. */
export function suggestMapping(headers: string[]): ColumnMapping {
  let saved: Record<string, string> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, string>;
  } catch {
    // Configuración guardada ilegible: se ignora.
  }
  const keys = headers.map(key);
  const mapping: ColumnMapping = {};
  for (const f of IMPORT_FIELDS) {
    let i = saved[f.key] ? keys.indexOf(saved[f.key]) : -1;
    if (i === -1) i = keys.findIndex((k) => (f.alias as readonly string[]).includes(k));
    if (i !== -1) mapping[f.key] = i;
  }
  return mapping;
}

export function rememberMapping(headers: string[], mapping: ColumnMapping): void {
  const saved: Record<string, string> = {};
  for (const [field, i] of Object.entries(mapping)) saved[field] = key(headers[i] ?? '');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
}
