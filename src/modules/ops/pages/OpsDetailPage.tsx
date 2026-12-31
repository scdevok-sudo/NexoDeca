/**
 * pages/OpsDetailPage.tsx — Detalle, estado, firma del observado, PDF y anulación. Ruta: /ops/:id.
 * PERMISOS: RLS (lectura) y RPC set_op_status / sign_op / void_op (escritura).
 */
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { deriveOpRrhh, getOp, getSignature, setOpStatus, signOp, voidOp } from '../api';
import { OpEstadoBadges, formatFecha } from '../components/OpsTable';
import { PdfActions } from '../components/PdfActions';
import { ReopenForm } from '../components/ReopenForm';
import { SignaturePad } from '../components/SignaturePad';
import { ESTADO_LABELS, type OpEstado } from '../types';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

const CARD = 'rounded-lg border border-slate-200 bg-white p-4 shadow-card';

export function OpsDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const [reapertura, setReapertura] = useState<OpEstado | null>(null);
  const op = useQuery({ queryKey: ['ops', 'detail', id], queryFn: () => getOp(id) });
  const firma = useQuery({ queryKey: ['ops', 'signature', id], queryFn: () => getSignature(id) });
  const action = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ops'] }),
  });

  if (op.isLoading) return <CardsSkeleton lines={4} />;
  if (!op.data) return <EmptyState tone="error" title="No se pudo cargar la OPS" description={errorMessage(op.error)} />;
  const o = op.data;
  // PERMISOS: Gerente y Resp. de SyH anulan cualquiera; quien la cargó, la suya (void_op, 0040).
  const puedeDerivar = user?.rol === 'gerente' || user?.rol === 'responsable_sht';
  const puedeAnular = user?.rol === 'gerente' || user?.rol === 'responsable_sht' || o.autor_id === user?.id;

  const datos: [string, string | null][] = [
    ['Fecha', formatFecha(o.fecha)],
    ['Tipo', o.tipo === 'positiva' ? 'Positiva' : 'Negativa'],
    ['Obra / proyecto', o.obra],
    ['Tarea', o.tarea],
    ['Persona observada', o.observado_nombre],
    ['Cargó', o.autor_nombre],
    ['Supervisor a cargo', o.supervisor_nombre],
    ['Responsable del seguimiento', o.responsable_nombre],
    ['Plazo', o.plazo && formatFecha(o.plazo)],
  ];
  const textos: [string, string | null][] = [
    ['Conductas', o.op_selected_behaviors.map((c) => c.op_behaviors?.nombre).join(' · ')],
    ['Observación', o.observacion],
    ['Acción correctiva inmediata', o.accion_inmediata],
    // Ya no se pide en el alta (reunión 29/12): solo se muestra en las OPS que la tienen cargada.
    ...(o.accion_correctiva ? [['Acción correctiva', o.accion_correctiva] as [string, string]] : []),
    ['Medida preventiva', o.medida_preventiva],
  ];

  return (
    <section className="space-y-6">
      <Link to="/ops" className={buttonClass('secondary')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a OPS
      </Link>

      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-slate-900">OPS N.º {o.numero}</h1>
          <OpEstadoBadges op={o} />
        </div>
        {o.anulada_at && <Aviso className="mt-3">Anulada: {o.anulada_motivo}</Aviso>}
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
          {datos.map(([label, valor]) => (
            <div key={label}>
              <dt className="text-slate-500">{label}</dt>
              <dd>{valor || '—'}</dd>
            </div>
          ))}
        </dl>
        <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
          {textos.map(([label, valor]) => (
            <div key={label}>
              <dt className="text-slate-500">{label}</dt>
              <dd className="whitespace-pre-wrap break-words">{valor || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className={CARD}>
        <h2 className="mb-3 font-medium text-slate-900">Firma de la persona observada</h2>
        {firma.data ? (
          <>
            <img src={firma.data} alt={`Firma de ${o.observado_nombre}`} className="max-h-32 rounded-md border border-slate-200" />
            <p className="mt-1 text-sm text-slate-500">Firmada el {new Date(o.firmado_at!).toLocaleString('es-AR')}</p>
          </>
        ) : o.anulada_at ? (
          <p className="text-sm text-slate-500">Sin firma.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-600">
              Pendiente de firma. Pasale el dispositivo a {o.observado_nombre} para que lea la observación y firme.
            </p>
            <SignaturePad saving={action.isPending} onSave={(png) => action.mutate(() => signOp(o.id, png))} />
          </>
        )}
      </div>

      {!o.anulada_at && (
        <div className={CARD + ' max-w-sm'}>
          <Select
            label="Estado del seguimiento"
            value={reapertura ?? o.estado}
            disabled={action.isPending}
            onChange={(e) => {
              // Se lee ANTES del mutate: el select es controlado y React lo devuelve al valor viejo antes de que corra la función.
              const estado = e.target.value as OpEstado;
              // Reabrir una OPS cerrada pide primero responsable y plazo (ReopenForm).
              if (o.estado === 'cerrada') setReapertura(estado === 'cerrada' ? null : estado);
              else action.mutate(() => setOpStatus(o.id, estado));
            }}
            options={Object.entries(ESTADO_LABELS).map(([value, label]) => ({ value, label }))}
          />
          {reapertura && o.estado === 'cerrada' && (
            <ReopenForm
              key={o.id}
              op={o}
              saving={action.isPending}
              onCancel={() => setReapertura(null)}
              onConfirm={(seguimiento) =>
                action.mutate(() => setOpStatus(o.id, reapertura, seguimiento), { onSuccess: () => setReapertura(null) })
              }
            />
          )}
        </div>
      )}

      {!o.anulada_at && (o.derivada_rrhh_at || puedeDerivar) && (
        <div className={CARD + ' max-w-sm space-y-2'}>
          <h2 className="font-medium text-slate-900">Apercibimiento</h2>
          {o.derivada_rrhh_at ? (
            <p className="text-sm text-slate-600">Derivada a RRHH el {new Date(o.derivada_rrhh_at).toLocaleDateString('es-AR')}.</p>
          ) : (
            <>
              <p className="text-sm text-slate-600">Queda registrado en las estadísticas. No se puede deshacer.</p>
              <Button variant="secondary" disabled={action.isPending} onClick={() => action.mutate(() => deriveOpRrhh(o.id))}>
                Derivar a RRHH
              </Button>
            </>
          )}
        </div>
      )}

      {action.isError && <Aviso tono="rojo">{errorMessage(action.error)}</Aviso>}
      <PdfActions input={{ opId: o.id }} label="Generar PDF de esta OPS" nombre={`ops-${o.numero}.pdf`} />

      {puedeAnular && !o.anulada_at && (
        <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 md:flex-row md:items-end">
          <Input label="Anular (indicá el motivo)" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <Button variant="danger" disabled={!motivo.trim() || action.isPending} onClick={() => action.mutate(() => voidOp(o.id, motivo))}>
            Anular OPS
          </Button>
        </div>
      )}
    </section>
  );
}
