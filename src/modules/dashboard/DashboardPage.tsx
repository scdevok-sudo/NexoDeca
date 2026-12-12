/**
 * DashboardPage.tsx — Indicadores de OPS y formación (F9). Ruta: /dashboard · roles: gerente, responsable_sht.
 * PERMISOS: los datos salen con RLS (esos dos roles ven todas las OPS). El panel de formación usa compliance_upcoming,
 * habilitada para el Resp. de Seg. e Higiene en 0035.
 * REGLA DE NEGOCIO: el ranking "por supervisor" cuenta quién CARGÓ más OPS (autor), como pidió Juan el 08/12.
 * TODO(consultar a Santi): gráficos de equipos y recursos cuando existan esos módulos (F1–F6).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { errorMessage } from '../../lib/apiError';
import { todayISO } from '../../lib/dates';
import { useUpcomingCompliance } from '../compliance';
import { listOps } from '../ops/api';
import { vencida } from '../ops/components/OpsTable';
import { ESTADO_LABELS, type OpEstado } from '../ops/types';
import { Bars, ChartCard } from './Charts';
import { desvios, desviosPeriodo, porMes, proceso, ranking } from './stats';

const TOP = 10;
const mesCorto = (m: string) => m.slice(5) + '/' + m.slice(2, 4);

export function DashboardPage() {
  const [desde, setDesde] = useState(() => todayISO().slice(0, 4) + '-01-01');
  const [hasta, setHasta] = useState(todayISO);
  const query = useQuery({ queryKey: ['ops', 'dashboard', desde, hasta], queryFn: () => listOps({ desde, hasta }) });
  const ops = (query.data ?? []).filter((o) => !o.anulada_at);
  const d = desvios(ops);
  const dp = desviosPeriodo(ops);
  const pr = proceso(ops);
  const maxCelda = Math.max(1, ...d.filas.flatMap((f) => Object.values(f.porMes)));
  const filas = (c: ReturnType<typeof ranking>) => c.slice(0, TOP).map((x) => ({ nombre: x.nombre, valores: [x.positivas, x.negativas] }));

  const tarjetas = [
    ['OPS en el período', ops.length],
    ['Negativas', ops.filter((o) => o.tipo === 'negativa').length],
    ['Pendientes de firma', ops.filter((o) => !o.firmado_at).length],
    ['Con plazo vencido', ops.filter(vencida).length],
    ['Firmadas por el observado', pr.firmadas],
    ['Derivadas a RRHH', pr.rrhh],
  ] as const;

  return (
    <section className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
      <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-2 md:max-w-lg">
        <Input label="Desde" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
        <Input label="Hasta" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
      </div>

      {query.isLoading ? (
        <EmptyState tone="loading" title="Calculando…" />
      ) : query.isError ? (
        <EmptyState tone="error" title="No se pudieron calcular los indicadores" description={errorMessage(query.error)} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {tarjetas.map(([label, valor]) => (
              <div key={label} className="rounded-lg border border-slate-200 bg-white p-3 shadow-card">
                <p className="text-sm text-slate-500">{label}</p>
                <p className="text-2xl font-semibold text-slate-900">{valor}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Ranking por empleado" note={`Persona observada · primeros ${TOP}`}>
              <Bars rows={filas(ranking(ops, (o) => [o.observado_id, o.observado_nombre]))} />
            </ChartCard>
            <ChartCard title="Ranking por supervisor" note={`Quién registró más OPS · primeros ${TOP}`}>
              <Bars rows={filas(ranking(ops, (o) => [o.autor_id, o.autor_nombre]))} />
            </ChartCard>
            <ChartCard title="OPS por mes">
              <Bars rows={porMes(ops).map((x) => ({ nombre: mesCorto(x.nombre), valores: [x.positivas, x.negativas] }))} />
            </ChartCard>
            <ChartCard title="Proceso de las OPS" note="Firma del observado y derivación a RRHH">
              <Bars
                rows={
                  ops.length === 0
                    ? []
                    : [
                        { nombre: 'Firmadas por el observado', valores: [pr.firmadas] },
                        { nombre: 'Pendientes de firma', valores: [pr.sinFirma] },
                        { nombre: 'Derivadas a RRHH', valores: [pr.rrhh] },
                      ]
                }
              />
            </ChartCard>
            <ChartCard title="Estado del seguimiento">
              <Bars
                rows={
                  ops.length === 0
                    ? []
                    : (Object.keys(ESTADO_LABELS) as OpEstado[]).map((e) => ({
                        nombre: ESTADO_LABELS[e],
                        valores: [ops.filter((o) => o.estado === e).length],
                      }))
                }
              />
            </ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Desvíos predominantes del período" note={`Conductas más repetidas en OPS negativas · primeras ${TOP}`}>
              <Bars rows={dp.conductas.slice(0, TOP).map((x) => ({ nombre: x.nombre, valores: [x.total] }))} />
            </ChartCard>
            <ChartCard title="Desvíos por categoría" note="Grupo de conductas de las OPS negativas">
              <Bars rows={dp.categorias.map((x) => ({ nombre: x.nombre, valores: [x.total] }))} />
            </ChartCard>
          </div>

          <ChartCard title="Desvíos predominantes por mes" note="Conductas marcadas en OPS negativas">
            {d.filas.length === 0 ? (
              <EmptyState title="Sin desvíos en el período" />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 pr-3 text-left">Conducta</th>
                      {d.meses.map((m) => (
                        <th key={m} className="px-2 py-2 text-right">
                          {mesCorto(m)}
                        </th>
                      ))}
                      <th className="py-2 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.filas.map((f) => (
                      <tr key={f.nombre} className="border-t border-slate-100">
                        <th scope="row" className="py-2 pr-3 text-left font-normal text-slate-700">
                          {f.nombre}
                        </th>
                        {d.meses.map((m) => (
                          <td
                            key={m}
                            className="border-2 border-white px-2 py-1 text-right font-mono tabular-nums text-slate-900"
                            // Un solo tono: más intenso = más repetido. Tope 45% para que el número se siga leyendo.
                            style={{ backgroundColor: `rgb(39 135 229 / ${((f.porMes[m] ?? 0) / maxCelda) * 0.45})` }}
                          >
                            {f.porMes[m] ?? 0}
                          </td>
                        ))}
                        <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums">{f.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
        </>
      )}

      <Formacion />
    </section>
  );
}

function Formacion() {
  const list = useUpcomingCompliance({});
  const cuenta = (estado: string) => (list.data ?? []).filter((i) => i.estado === estado).length;
  return (
    <ChartCard title="Formación obligatoria pendiente" note="Situación de hoy (no depende del período)">
      {list.isLoading ? (
        <EmptyState tone="loading" title="Calculando…" />
      ) : list.isError ? (
        <EmptyState tone="error" title="No se pudo calcular" description={errorMessage(list.error)} />
      ) : (
        <Bars
          rows={[
            { nombre: 'Nunca realizada', valores: [cuenta('nunca')] },
            { nombre: 'Vencida', valores: [cuenta('vencida')] },
            { nombre: 'Por vencer', valores: [cuenta('por_vencer')] },
          ]}
        />
      )}
    </ChartCard>
  );
}
