/**
 * components/PersonnelImportModal.tsx — Subida de la planilla de nómina y visualización del informe.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - Mostrar procesados/importados/rechazados con motivo, puestos creados y lo que queda por completar.
 */

import { FileInput } from '../../../components/ui/FileInput';
import { useState } from 'react';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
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

  const pick = (f: File | null) => {
    setFile(f);
    setReport(null);
    setError(null);
  };

  const close = () => {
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
      setReport(await importMutation.mutateAsync([file]));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal open={open} title="Importar personal" onClose={close}>
      <div className="space-y-4 text-sm">
        <p className="text-slate-600">
          Subí la planilla de nómina (Excel o CSV) con las columnas OBRA, LEGAJO, DNI, NOMBRE Y APELLIDO y CATEGORIA.
          El nombre va como "Apellido, Nombre" y la categoría es el puesto: si no existe, se crea. Máximo 1 MB.
        </p>
        <FileInput
          accept=".xlsx,.csv"
          buttonText="Elegir planilla"
          file={file}
          onChange={pick}
        />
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
            {report.puestosCreados.length > 0 && <p>Puestos creados: {report.puestosCreados.join(', ')}.</p>}
            {report.importados > 0 && (
              <p className="text-slate-600">
                Quedan por completar: la fecha de ingreso
                {report.sinCategoria > 0 && ` y el puesto de ${report.sinCategoria} sin categoría`}.
              </p>
            )}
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
          <Button onClick={() => void upload()} disabled={!file || importMutation.isPending}>
            {importMutation.isPending ? 'Importando…' : 'Importar'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}