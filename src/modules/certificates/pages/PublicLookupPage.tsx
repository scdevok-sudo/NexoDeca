/**
 * pages/PublicLookupPage.tsx — Consulta pública del Operario por DNI (fuera del AppShell).
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - No mostrar menú ni datos de otras personas. Responsive.
 *  - Ruta: /consulta · roles: público
 */

import { errorMessage } from '../../../lib/apiError';
import { CertificateCards } from '../components/CertificateCards';
import { EmptyState } from '../../../components/ui/EmptyState';
import { PieMarca } from '../../../components/ui/PieMarca';
import { DniLookupForm } from '../components/DniLookupForm';
import { useLookupByDni } from '../hooks';
import { Aviso } from '../../../components/ui/Aviso';

// PERMISOS: público, sin login. La Edge Function certificates-by-dni es la que decide qué se devuelve.
// REGLA DE NEGOCIO: un único mensaje si no hay resultados (exista o no el DNI): no confirma ni niega nada.
export function PublicLookupPage() {
  const lookup = useLookupByDni();
  const certificados = lookup.data?.certificados;

  return (
    <main className="flex min-h-screen flex-col bg-slate-100">
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 md:py-12">
        <header className="space-y-1 text-center">
          <p className="text-sm font-semibold tracking-wide text-slate-500">DECA ELECTROMECÁNICA · NEXORIS</p>
          <h1 className="text-2xl font-semibold text-slate-900">Consultá tus certificados</h1>
          <p className="text-sm text-slate-600">Ingresá tu DNI para ver y descargar los certificados de tus capacitaciones.</p>
        </header>

        <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
          <DniLookupForm
            loading={lookup.isPending}
            onSubmit={(dni) => {
              lookup.reset();
              lookup.mutate(dni);
            }}
          />
        </div>

        {lookup.isError && (
          <Aviso tono="rojo" className="text-center" role="alert">
            {errorMessage(lookup.error)}
          </Aviso>
        )}

        {certificados && (
          <div className="space-y-3">
            {certificados.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white shadow-card">
                <EmptyState
                  title="No encontramos certificados para ese DNI"
                  description="Si creés que es un error, consultalo con tu capacitador."
                />
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-600">
                  {certificados.length === 1 ? '1 certificado' : `${certificados.length} certificados`}. Los enlaces de
                  descarga vencen a los 10 minutos: si vencen, volvé a consultar.
                </p>
                <CertificateCards items={certificados} />
              </>
            )}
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
