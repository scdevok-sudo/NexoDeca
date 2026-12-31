/**
 * DashboardPage.tsx — Indicadores de OPS y formación (F9). Ruta: /dashboard · roles: gerente, responsable_sht.
 * PERMISOS: los datos salen con RLS (esos dos roles ven todas las OPS). El panel de formación usa compliance_upcoming,
 * habilitada para el Resp. de Seg. e Higiene en 0035.
 * REGLA DE NEGOCIO: el ranking "por supervisor" cuenta quién CARGÓ más OPS (autor), como pidió Juan el 08/12.
 * El período filtra los indicadores de OPS; "Necesita acción" y Formación son la situación de hoy.
 * TODO(consultar a Santi): gráficos de equipos y recursos cuando existan esos módulos (F1–F6).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, Eye } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { errorMessage, fromPostgrestError } from '../../lib/apiError';
import { supabase } from '../../lib/supabase';
import { todayISO } from '../../lib/dates';
import { useUpcomingCompliance } from '../compliance';
import { listOps } from '../ops/api';
import { vencida } from '../ops/components/OpsTable';
import { ESTADO_LABELS, type OpEstado } from '../ops/types';
import { Bars, ChartCard, LeyendaTipo, MonthColumns, RankingBars } from './Charts';
import { COLOR } from './colors';
import { Donut } from './Donut';
import { KpiCard, type Tono } from './KpiCard';
import { NeedsAction } from './NeedsAction';
import { desvios, desviosPeriodo, ranking, ultimosMeses, type Conteo } from './stats';
import { CardsSkeleton, DonutSkeleton, Skeleton } from '../../components/ui/Skeleton';

const TOP = 10;
const COLOR_ESTADO: Record<OpEstado, string> = { abierta: COLOR.naranja, en_seguimiento: COLOR.azul, cerrada: COLOR.verde };
const maximo = (c: Conteo[]) => Math.max(1, ...c.map((x) => x.positivas + x.negativas));
const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0) + '%';

/** Personal activo capacitado vs. sin capacitar (RPC training_coverage, 0049). PERMISOS: Gerente y Resp. SyH. */
async function trainingCoverage() {
  const { data, error } = await supabase.rpc('training_coverage');
  if (error) throw fromPostgrestError(error);
  return (data as { capacitados: number; sin_capacitar: number }[])[0];
}
const mesCorto = (m: string) => m.slice(5) + '/' + m.slice(2, 4);

/** Forma de los indicadores de OPS: seis tarjetas, dos donuts y el gráfico por mes. */
function DashboardOpsSkeleton() {
  return (
    <>
      <CardsSkeleton count={6} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" />
      <div className="grid gap-4 lg:grid-cols-2">
        {['Estado de las OPS', 'Proceso de las OPS'].map((titulo) => (
          <ChartCard key={titulo} title={titulo}>
            <DonutSkeleton />
          </ChartCard>
        ))}
      </div>
      <ChartCard title="OPS por mes">
        <Skeleton className="h-48 w-full" />
      </ChartCard>
    </>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [desde, setDesde] = useState(() => todayISO().slice(0, 4) + '-01-01');
  const [hasta, setHasta] = useState(todayISO);
  // Se traen todas: lo atrasado y la tendencia de 6 meses no dependen del período elegido.
  const query = useQuery({ queryKey: ['ops', 'dashboard'], queryFn: () => listOps() });
  const formacion = useUpcomingCompliance({});
  const cobertura = useQuery({ queryKey: ['trainings', 'coverage'], queryFn: trainingCoverage });

  const todas = (query.data ?? []).filter((o) => !o.anulada_at);
  const ops = todas.filter((o) => (!desde || o.fecha >= desde) && (!hasta || o.fecha <= hasta));
  const d = desvios(ops);
  const dp = desviosPeriodo(ops);
  const maxCelda = Math.max(1, ...d.filas.flatMap((f) => Object.values(f.porMes)));
  const porEmpleado = ranking(ops, (o) => [o.observado_id, o.observado_nombre]);
  const porSupervisor = ranking(ops, (o) => [o.autor_id, o.autor_nombre]);
  const cuenta = (estado: string) => (formacion.data ?? []).filter((i) => i.estado === estado).length;

  const total = ops.length;
  const negativas = ops.filter((o) => o.tipo === 'negativa').length;
  const sinFirma = ops.filter((o) => !o.firmado_at).length;
  const plazoVencido = ops.filter(vencida).length;
  const derivadas = ops.filter((o) => o.derivada_rrhh_at);
  const rrhhAbiertas = derivadas.filter((o) => o.estado !== 'cerrada').length;
  const tono = (n: number, siHay: Tono): Tono => (n > 0 ? siHay : 'bien');
  const icono = (n: number) => (n > 0 ? AlertTriangle : CheckCircle2);

  return (
    <section className="space-y-8">
      <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>

      {(query.isLoading || formacion.isLoading) && (
        <CardsSkeleton count={4} lines={3} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" />
      )}
      {query.isSuccess && formacion.isSuccess && (
        <NeedsAction ops={query.data} formacionVencida={cuenta('vencida')} puedeVerVencimientos={user?.rol === 'gerente'} />
      )}

      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Formación</h2>
          <p className="text-sm text-slate-500">Situación de hoy (no depende del período).</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Personal capacitado" note="Personal activo con al menos un curso aprobado">
            {cobertura.isLoading ? (
              <DonutSkeleton />
            ) : cobertura.isError ? (
              <EmptyState tone="error" title="No se pudo calcular" description={errorMessage(cobertura.error)} />
            ) : (
              <Donut
                unidad="personas"
                porciones={[
                  { nombre: 'Capacitado', valor: cobertura.data?.capacitados ?? 0, color: COLOR.azul },
                  { nombre: 'Sin capacitar', valor: cobertura.data?.sin_capacitar ?? 0, color: COLOR.naranja },
                ]}
              />
            )}
          </ChartCard>
          <ChartCard title="Formación obligatoria pendiente" note="Por persona y curso">
            {formacion.isLoading ? (
              <DonutSkeleton />
            ) : formacion.isError ? (
              <EmptyState tone="error" title="No se pudo calcular" description={errorMessage(formacion.error)} />
            ) : (
              <Donut
                unidad="pendientes"
                porciones={[
                  { nombre: 'Vencida', valor: cuenta('vencida'), color: COLOR.rojo },
                  { nombre: 'Por vencer', valor: cuenta('por_vencer'), color: COLOR.ambar },
                  { nombre: 'Nunca realizada', valor: cuenta('nunca'), color: COLOR.azul },
                ]}
              />
            )}
          </ChartCard>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Auditorías operativas</h2>
            <p className="text-sm text-slate-500">OPS del período elegido.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:w-80">
            <Input label="Desde" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
            <Input label="Hasta" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} />
          </div>
        </div>

        {query.isLoading ? (
          <DashboardOpsSkeleton />
        ) : query.isError ? (
          <EmptyState tone="error" title="No se pudieron calcular los indicadores" description={errorMessage(query.error)} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard label="OPS en el período" valor={total} contexto={`${total - negativas} positivas`} Icono={Eye} tono="neutro" />
              <KpiCard label="Negativas" valor={negativas} contexto={`${pct(negativas, total)} del total`} Icono={icono(negativas)} tono={tono(negativas, 'critico')} />
              <KpiCard label="Pendientes de firma" valor={sinFirma} contexto={sinFirma ? 'Falta la firma del observado' : 'Todas firmadas'} Icono={icono(sinFirma)} tono={tono(sinFirma, 'atencion')} />
              <KpiCard label="Con plazo vencido" valor={plazoVencido} contexto={plazoVencido ? 'Seguimiento atrasado' : 'Nada atrasado'} Icono={icono(plazoVencido)} tono={tono(plazoVencido, 'critico')} />
              <KpiCard label="Firmadas por el observado" valor={total - sinFirma} contexto={`${pct(total - sinFirma, total)} del total`} Icono={sinFirma ? Clock : CheckCircle2} tono={sinFirma ? 'neutro' : 'bien'} />
              <KpiCard label="Derivadas a RRHH" valor={derivadas.length} contexto={rrhhAbiertas ? `${rrhhAbiertas} sin resolver` : 'Ninguna sin resolver'} Icono={icono(rrhhAbiertas)} tono={tono(rrhhAbiertas, 'atencion')} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Estado de las OPS" note="Seguimiento">
                <Donut
                  unidad="OPS"
                  porciones={(Object.keys(ESTADO_LABELS) as OpEstado[]).map((e) => ({
                    nombre: ESTADO_LABELS[e],
                    valor: ops.filter((o) => o.estado === e).length,
                    color: COLOR_ESTADO[e],
                  }))}
                />
              </ChartCard>
              <ChartCard title="Proceso de las OPS" note="Firma del observado y derivación a RRHH">
                {/* Porciones excluyentes: una derivada puede estar firmada o no, y se cuenta una sola vez. */}
                <Donut
                  unidad="OPS"
                  porciones={[
                    { nombre: 'Firmadas, sin derivar', valor: ops.filter((o) => o.firmado_at && !o.derivada_rrhh_at).length, color: COLOR.verde },
                    { nombre: 'Pendientes de firma, sin derivar', valor: ops.filter((o) => !o.firmado_at && !o.derivada_rrhh_at).length, color: COLOR.ambar },
                    { nombre: 'Derivadas a RRHH', valor: derivadas.length, color: COLOR.azul },
                  ]}
                />
              </ChartCard>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">Positivas y negativas</h3>
                <LeyendaTipo />
              </div>
              <ChartCard title="OPS por mes" note="Últimos 6 meses hasta la fecha «Hasta»">
                <MonthColumns rows={ultimosMeses(todas, hasta || todayISO())} />
              </ChartCard>
              <div className="grid gap-4 lg:grid-cols-2">
                <ChartCard title="Ranking por empleado" note={`Persona observada · primeros ${TOP}`}>
                  <RankingBars rows={porEmpleado.slice(0, TOP)} max={maximo(porEmpleado)} />
                </ChartCard>
                <ChartCard title="Ranking por supervisor" note={`Quién registró más OPS · primeros ${TOP}`}>
                  <RankingBars rows={porSupervisor.slice(0, TOP)} max={maximo(porSupervisor)} />
                </ChartCard>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Desvíos predominantes del período" note={`Conductas en OPS negativas · primeras ${TOP}`}>
                <Bars rows={dp.conductas.slice(0, TOP)} />
              </ChartCard>
              <ChartCard title="Desvíos por categoría" note="Grupo de conductas de las OPS negativas">
                <Bars rows={dp.categorias} />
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
      </div>
    </section>
  );
}
