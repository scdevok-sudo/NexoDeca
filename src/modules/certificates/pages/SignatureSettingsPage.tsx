/**
 * pages/SignatureSettingsPage.tsx — Firmas del Responsable de Seguridad e Higiene para los certificados.
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - Lista de firmas guardadas (nombre, cargo, matrícula, imagen): alta, edición y baja lógica (nunca se borran).
 *  - Una sola está "activa" (en uso): firma la próxima tanda de certificados. Se puede cambiar antes de generar.
 *  - Sin ninguna activa, el certificado deja la línea en blanco para firmar a mano.
 *  - Ruta: /certificate-signature · roles: gerente
 */

import { useState } from 'react';
import { CheckCircle2, ImageOff, PenLine, Plus } from 'lucide-react';
import { errorMessage } from '../../../lib/apiError';
import { Aviso } from '../../../components/ui/Aviso';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FilterChip, FilterChipGroup } from '../../../components/ui/FilterChip';
import { Modal } from '../../../components/ui/Modal';
import { SignatureForm } from '../components/SignatureForm';
import { useSetSignatureActivo, useSetSignatureEnUso, useSignatures } from '../hooks';
import type { CertificateSignature } from '../types';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

// PERMISOS: solo Gerente (guard en routes/index.tsx; la verificación real es RLS, 0029).
// REGLA DE NEGOCIO: es una imagen estática, no firma digital. Elegir otra firma aplica a los certificados que se generen
//   DESDE AHORA: los PDF ya emitidos son inmutables y no cambian. Una firma nunca se borra: se da de baja.
export function SignatureSettingsPage() {
  const list = useSignatures();
  const setEnUso = useSetSignatureEnUso();
  const setActivo = useSetSignatureActivo();
  const [editing, setEditing] = useState<CertificateSignature | 'new' | null>(null);
  const [showBajas, setShowBajas] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (p: Promise<unknown>) => {
    setError(null);
    p.catch((err: unknown) => setError(errorMessage(err)));
  };

  if (list.isLoading) return <CardsSkeleton />;
  if (list.isError) return <EmptyState tone="error" title="No se pudieron cargar las firmas" description={errorMessage(list.error)} />;

  const all = list.data ?? [];
  const enUso = all.find((s) => s.enUso);
  const rows = all.filter((s) => showBajas || s.activo);
  const bajas = all.filter((s) => !s.activo).length;

  return (
    <section className="max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900">Firma de los certificados</h1>
          <p className="text-sm text-slate-600">
            Guardá las firmas del Responsable de Seguridad e Higiene y elegí cuál firma la próxima tanda de certificados.
            Los certificados ya emitidos no cambian si después elegís otra.
          </p>
        </div>
        <Button className="shrink-0" onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Agregar firma
        </Button>
      </div>

      {enUso ? (
        <Aviso tono="verde" titulo="Firma activa">
          Los certificados que se generen ahora salen firmados por <strong>{enUso.nombre}</strong>
          {enUso.cargo ? `, ${enUso.cargo}` : ''}.
        </Aviso>
      ) : (
        <Aviso tono="ambar" titulo="No hay ninguna firma activa">
          Los certificados que se generen ahora salen con la línea en blanco para firmar a mano.
          {all.some((s) => s.activo) ? ' Elegí una de la lista con "Usar esta firma".' : ' Agregá una firma para empezar.'}
        </Aviso>
      )}

      {error && (
        <Aviso tono="rojo" role="alert">
          {error}
        </Aviso>
      )}

      {bajas > 0 && (
        <FilterChipGroup label="Mostrar">
          <FilterChip active={!showBajas} onClick={() => setShowBajas(false)}>
            Activas
          </FilterChip>
          <FilterChip active={showBajas} onClick={() => setShowBajas(true)}>
            Con bajas ({bajas})
          </FilterChip>
        </FilterChipGroup>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white shadow-card">
          <EmptyState
            icon={PenLine}
            title="Todavía no hay firmas guardadas"
            description="Agregá la firma del Responsable de Seguridad e Higiene para que aparezca en los certificados."
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((s) => (
            <li
              key={s.id}
              className={
                'rounded-lg border bg-white p-4 shadow-card ' +
                (s.enUso ? 'border-brand-500 ring-1 ring-brand-500/30' : 'border-slate-200') +
                (s.activo ? '' : ' opacity-75')
              }
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{s.nombre}</p>
                    {s.enUso && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-800 px-2 py-0.5 text-xs font-semibold text-white">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Activa
                      </span>
                    )}
                    {!s.activo && <Badge tone="neutral">De baja</Badge>}
                  </div>
                  <p className="text-sm text-slate-600">
                    {[s.cargo, s.matricula ? `Mat. ${s.matricula}` : ''].filter(Boolean).join(' · ') || 'Sin cargo ni matrícula'}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    {s.firmaPath ? (
                      <>
                        <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> Con imagen de firma
                      </>
                    ) : (
                      <>
                        <ImageOff className="h-3.5 w-3.5" aria-hidden="true" /> Sin imagen: línea en blanco
                      </>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {s.activo && !s.enUso && (
                    <Button
                      variant="primary"
                      loading={setEnUso.isPending && setEnUso.variables === s.id}
                      onClick={() => run(setEnUso.mutateAsync(s.id))}
                    >
                      Usar esta firma
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => setEditing(s)}>
                    Editar
                  </Button>
                  {s.activo ? (
                    <Button
                      variant="secondary"
                      loading={setActivo.isPending && setActivo.variables?.id === s.id}
                      onClick={() => run(setActivo.mutateAsync({ id: s.id, activo: false }))}
                    >
                      Dar de baja
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      loading={setActivo.isPending && setActivo.variables?.id === s.id}
                      onClick={() => run(setActivo.mutateAsync({ id: s.id, activo: true }))}
                    >
                      Reactivar
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {enUso && (
        <p className="text-xs text-slate-500">
          Para generar una tanda sin firma, dá de baja la firma activa: el certificado sale con la línea en blanco.
        </p>
      )}

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Agregar firma' : 'Editar firma'}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <SignatureForm
            key={editing === 'new' ? 'new' : editing.id}
            signature={editing === 'new' ? undefined : editing}
            onSaved={() => setEditing(null)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </section>
  );
}
