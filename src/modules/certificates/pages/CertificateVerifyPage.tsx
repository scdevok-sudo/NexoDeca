/**
 * pages/CertificateVerifyPage.tsx — Verificación pública de un certificado (a donde lleva el QR del PDF).
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - Confirmar autenticidad: nombre, tema, fecha, nro de registro, vigencia y estado. Sin DNI ni descarga.
 *  - Ruta: /certificado/:id · roles: público (fuera del AppShell)
 */

import { PieMarca } from '../../../components/ui/PieMarca';
import { useParams } from 'react-router-dom';
import { errorMessage } from '../../../lib/apiError';
import { useVerifyCertificate } from '../hooks';
import type { VerifyStatus } from '../types';
import { Aviso, type AvisoTono } from '../../../components/ui/Aviso';

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const ESTADO: Record<VerifyStatus, { texto: string; tono: AvisoTono }> = {
  vigente: { texto: 'Certificado auténtico y vigente', tono: 'verde' },
  vencido: { texto: 'Certificado auténtico, pero vencido', tono: 'ambar' },
  anulado: { texto: 'Certificado anulado: ya no es válido', tono: 'rojo' },
};

// PERMISOS: público, sin login. La Edge Function certificate-verify decide qué se devuelve (datos mínimos).
// REGLA DE NEGOCIO: un id inexistente o mal formado muestra el mismo mensaje: no se filtra nada.
export function CertificateVerifyPage() {
  const { id = '' } = useParams();
  const verify = useVerifyCertificate(id);
  const cert = verify.data;

  return (
    <main className="flex min-h-screen flex-col bg-slate-100">
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 md:py-12">
        <header className="space-y-1 text-center">
          <p className="text-sm font-semibold tracking-wide text-slate-500">DECA ELECTROMECÁNICA · NEXORIS</p>
          <h1 className="text-2xl font-semibold text-slate-900">Verificación de certificado</h1>
        </header>

        {verify.isLoading && <p className="text-center text-sm text-slate-600">Verificando…</p>}

        {verify.isError && (
          <Aviso tono="rojo" className="text-center" role="alert">
            {errorMessage(verify.error)}
          </Aviso>
        )}

        {verify.isSuccess && !cert && (
          <p className="rounded-lg border border-slate-200 bg-white shadow-card p-6 text-center text-sm text-slate-700">
            No encontramos ese certificado. Revisá que el código QR esté completo o consultalo con tu capacitador.
          </p>
        )}

        {cert && (
          <div className="space-y-4">
            <Aviso tono={ESTADO[cert.estado].tono} titulo={ESTADO[cert.estado].texto} />
          <div className="overflow-hidden rounded-lg border-4 border-double border-brand-800 bg-white shadow-card">
            <div className="space-y-4 p-6 text-center md:p-10">
              <p className="text-sm text-slate-500">Se certifica que</p>
              <p className="text-2xl font-bold text-slate-900 md:text-3xl">{cert.nombreCompleto}</p>
              <p className="text-sm text-slate-500">aprobó la capacitación</p>
              <p className="text-lg font-semibold text-slate-900 md:text-xl">{cert.temaNombre}</p>
              {cert.leyenda && <p className="text-sm font-semibold text-slate-900">{cert.leyenda}</p>}
              <dl className="grid gap-3 pt-4 text-sm md:grid-cols-3">
                <div>
                  <dt className="text-slate-500">Dictada el</dt>
                  <dd className="font-medium text-slate-900">{formatDate(cert.fecha)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Válido hasta</dt>
                  <dd className="font-medium text-slate-900">{cert.venceEl ? formatDate(cert.venceEl) : 'No vence'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nro. de registro</dt>
                  <dd className="font-medium text-slate-900">{cert.nroRegistro}</dd>
                </div>
              </dl>
            </div>
          </div>
          </div>
        )}
      </div>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <PieMarca compacto />
        </div>
      </footer>
    </main>
  );
}
