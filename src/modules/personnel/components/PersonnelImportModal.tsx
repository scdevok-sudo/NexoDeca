/**
 * components/PersonnelImportModal.tsx — Subida del CSV y visualización del informe.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - Paso de mapeo de columnas (csvMapping.ts) y después mostrar procesados/importados/rechazados con motivo.
 */

import { FileInput } from '../../../components/ui/FileInput';
import { useState } from 'react';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { IMPORT_FIELDS, readHeaders, rememberMapping, suggestMapping, type ColumnMapping } from '../csvMapping';
import { useImportPersonnel } from '../hooks';
import type { ImportReport } from '../types';
import { Aviso } from '../../../components/ui/Aviso';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function PersonnelImportModal({ open, onClose }: Props) {
  const importMutation = useImportPersonnel();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const missing = IMPORT_FIELDS.filter((f) => f.required && mapping[f.key] === undefined);

  const pick = async (f: File | null) => {
    setFile(f);
    setReport(null);
    setError(null);
    const cols = f ? await readHeaders(f) : [];
    setHeaders(cols);
    setMapping(suggestMapping(cols));
  };

  const close = () => {
    setHeaders([]);
    setFile(null);
    setReport(null);
    setError(null);
    onClose();
  };

  const upload = async () => {
    if (!file) return;
    setError(null);
    setReport(null);
    try {
      setReport(await importMutation.mutateAsync([file, mapping]));
      rememberMapping(headers, mapping);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal open={open} title="Importar personal (CSV)" onClose={close}>
      <div className="space-y-4 text-sm">
        <p className="text-slate-600">
          Elegí el archivo y después indicá qué columna corresponde a cada dato. La primera fila son los títulos.
          Separador coma o punto y coma. Fecha AAAA-MM-DD o DD/MM/AAAA. Contrato: Obras eléctricas 2026, Retrofit, Ypf Luz
          o Proyecto NSE05. Máximo 1 MB.
        </p>
        <FileInput
          accept=".csv,text/csv"
          buttonText="Elegir archivo CSV"
          file={file}
          onChange={(f) => void pick(f)}
        />
        {headers.length > 0 && (
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-medium text-slate-900">Columnas del archivo</legend>
            {IMPORT_FIELDS.map((f) => (
              <Select
                key={f.key}
                label={f.label + (f.required ? '' : ' (opcional)')}
                value={mapping[f.key] ?? ''}
                onChange={(e) => {
                  const next = { ...mapping };
                  if (e.target.value === '') delete next[f.key];
                  else next[f.key] = Number(e.target.value);
                  setMapping(next);
                }}
                options={[{ value: '', label: 'No está en el archivo' }].concat(
                  headers.map((h, i) => ({ value: String(i), label: h || `Columna ${i + 1}` })),
                )}
              />
            ))}
          </fieldset>
        )}
        {error && (
          <Aviso tono="rojo" role="alert">
            {error}
          </Aviso>
        )}
        {report && (
          <div role="status" className="space-y-2">
            <p>
              Procesados: <strong>{report.procesados}</strong> · Importados: <strong>{report.importados}</strong> ·
              Rechazados: <strong>{report.rechazados.length}</strong>
            </p>
            {report.rechazados.length > 0 && (
              <ul className="max-h-48 overflow-y-auto rounded border border-slate-200 p-2">
                {report.rechazados.map((r) => (
                  <li key={r.fila}>
                    Fila {r.fila}: {r.motivo}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>
            Cerrar
          </Button>
          <Button onClick={() => void upload()} disabled={!file || missing.length > 0 || importMutation.isPending}>
            {importMutation.isPending ? 'Importando…' : 'Importar'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}