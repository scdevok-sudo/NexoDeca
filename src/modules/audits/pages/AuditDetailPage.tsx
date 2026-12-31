/**
 * pages/AuditDetailPage.tsx — Detalle de una auditoría o visita (solo lectura, imprimible). Rutas: …/:id
 * PERMISOS: anulan solo Gerente y Resp. de SyH (void_field_audit, 0041). El Supervisor ve las de su frente, sin anular.
 */
import { useState } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { getAudit, listItems, voidAudit } from '../api';
import { FORMULARIOS, type Formulario } from '../types';
import { formatFecha } from './AuditsListPage';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

const CARD = 'rounded-lg border border-slate-200 bg-white p-4 shadow-card';

export function AuditDetailPage({ formulario }: { formulario: Formulario }) {
  const f = FORMULARIOS[formulario];
  const { id = '' } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState('');
  const audit = useQuery({ queryKey: ['audits', 'detail', id], queryFn: () => getAudit(id) });
  const items = useQuery({ queryKey: ['audits', 'items', formulario], queryFn: () => listItems(formulario) });
  const anular = useMutation({
    mutationFn: () => voidAudit(id, motivo),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['audits'] }),
  });

  if (audit.isLoading || items.isLoading) return <CardsSkeleton lines={4} />;
  if (!audit.data) return <EmptyState tone="error" title="No se pudo cargar" description={errorMessage(audit.error)} />;
  const a = audit.data;
  const puedeAnular = user?.rol === 'gerente' || user?.rol === 'responsable_sht';
  const respuestas = new Map(a.field_audit_answers.map((r) => [r.item_id, r]));

  const datos: [string, string | null][] = [
    ['Fecha', formatFecha(a.fecha)],
    [f.lugar, a.lugar],
    ['Supervisor', a.supervisor_nombre],
    ['Técnico de SyH', a.tecnico_nombre],
    ...(formulario === 'frente'
      ? ([['Capataz', a.capataz_nombre], ['Contrato', a.contrato]] as [string, string | null][])
      : ([['Detalle de la actividad', a.detalle]] as [string, string | null][])),
    ['Cargó', a.autor_nombre],
  ];

  return (
    <section className="space-y-6">
      <div className="no-print flex flex-wrap gap-2">
        <Link to={f.ruta} className={buttonClass('secondary')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {formulario === 'frente' ? 'Volver a Frentes' : 'Volver a Visitas'}
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Imprimir
        </Button>
      </div>

      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              {f.prefijo} N.º {a.numero}
            </h1>
            <p className="text-sm text-slate-600">{f.titulo} · {f.codigo}</p>
          </div>
          {a.anulada_at ? <Badge>Anulada</Badge> : <Badge tone="success">Firmada</Badge>}
        </div>
        {a.anulada_at && <Aviso className="mt-3">Anulada: {a.anulada_motivo}</Aviso>}
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
          {datos.map(([label, valor]) => (
            <div key={label}>
              <dt className="text-slate-500">{label}</dt>
              <dd className="whitespace-pre-wrap break-words">{valor || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className={CARD}>
        <ul className="divide-y divide-slate-100">
          {(items.data ?? []).map((i, idx, todos) => {
            const r = respuestas.get(i.id);
            const encabezado = i.bloque && todos[idx - 1]?.bloque_orden !== i.bloque_orden;
            return (
              <li key={i.id} className="py-2">
                {encabezado && <h2 className="mb-1 mt-3 font-semibold text-slate-900">{`${i.bloque_orden}. ${i.bloque}`}</h2>}
                <div className="flex flex-col gap-1 text-sm md:flex-row md:items-start md:justify-between md:gap-4">
                  <p className="text-slate-900">
                    {i.codigo && <span className="mr-2 font-mono text-slate-500">{i.codigo}</span>}
                    {i.texto}
                  </p>
                  <Badge tone={r?.respuesta === 'no' ? 'danger' : r?.respuesta === 'si' ? 'success' : 'neutral'}>
                    {r ? f.respuestas[r.respuesta] : '—'}
                  </Badge>
                </div>
                {r?.observacion && <p className="mt-1 text-sm text-slate-600">{f.campoObs}: {r.observacion}</p>}
              </li>
            );
          })}
        </ul>
      </div>

      <div className={CARD + ' space-y-3'}>
        {formulario === 'visita' && (
          <div className="text-sm">
            <p className="text-slate-500">Observaciones</p>
            <p className="whitespace-pre-wrap break-words">{a.observaciones || '—'}</p>
          </div>
        )}
        <p className="text-sm">
          <span className="text-slate-500">{f.firmante}: </span>
          {a.realizado_por}
        </p>
        <img src={a.firma_png} alt={`Firma de ${a.realizado_por}`} className="max-h-32 rounded-md border border-slate-200" />
      </div>

      {!a.anulada_at && puedeAnular && (
        <div className="no-print flex flex-col gap-2 border-t border-slate-200 pt-4 md:flex-row md:items-end">
          <Input label="Anular (indicá el motivo)" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <Button variant="danger" disabled={!motivo.trim() || anular.isPending} onClick={() => anular.mutate()}>
            Anular
          </Button>
        </div>
      )}
      {anular.isError && <Aviso tono="rojo">{errorMessage(anular.error)}</Aviso>}
    </section>
  );
}
