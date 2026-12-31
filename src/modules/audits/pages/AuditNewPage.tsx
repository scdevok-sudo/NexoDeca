/**
 * pages/AuditNewPage.tsx — Alta de una auditoría de frente o visita gerencial. Rutas: …/nueva
 * REGLA DE NEGOCIO: se responden todos los ítems y se firma al cargar; después no se edita (solo se anula).
 * PERMISOS: la RPC create_field_audit verifica el rol y valida todo.
 */
import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { TEXTAREA_CLASS, buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { todayISO } from '../../../lib/dates';
import { SignaturePad } from '../../ops/components/SignaturePad';
import { createAudit, listItems, listPeopleOptions } from '../api';
import { auditSchema, type AuditInput } from '../schemas';
import { FORMULARIOS, type AuditItem, type Formulario, type Respuesta } from '../types';

const CARD = 'rounded-lg border border-slate-200 bg-white p-4 shadow-card';
const LABEL = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600';

export function AuditNewPage({ formulario }: { formulario: Formulario }) {
  const f = FORMULARIOS[formulario];
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [v, setV] = useState({
    fecha: todayISO(),
    lugar: '',
    supervisor_id: '',
    capataz_id: '',
    tecnico_id: '',
    contrato: '',
    detalle: '',
    observaciones: '',
    realizado_por: user?.nombre ?? '',
    firma_png: '',
  });
  const [resp, setResp] = useState<Record<string, { respuesta?: Respuesta; observacion: string }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const items = useQuery({ queryKey: ['audits', 'items', formulario], queryFn: () => listItems(formulario) });
  const people = useQuery({ queryKey: ['ops', 'people'], queryFn: listPeopleOptions });
  const create = useMutation({
    mutationFn: createAudit,
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ['audits'] });
      navigate(`${f.ruta}/${id}`, { replace: true });
    },
  });

  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const options = (primera: string) =>
    [{ value: '', label: primera }].concat((people.data ?? []).map((p) => ({ value: p.id, label: p.nombre })));
  const setItem = (id: string, cambio: Partial<{ respuesta: Respuesta; observacion: string }>) =>
    setResp((prev) => ({ ...prev, [id]: { ...prev[id], observacion: prev[id]?.observacion ?? '', ...cambio } }));

  const bloques = new Map<number, { nombre: string | null; items: AuditItem[] }>();
  for (const i of items.data ?? []) {
    const b = bloques.get(i.bloque_orden) ?? { nombre: i.bloque, items: [] };
    b.items.push(i);
    bloques.set(i.bloque_orden, b);
  }
  const faltan = (items.data ?? []).filter((i) => !resp[i.id]?.respuesta).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: AuditInput = {
      formulario,
      ...v,
      respuestas: (items.data ?? []).flatMap((i) =>
        resp[i.id]?.respuesta ? [{ item_id: i.id, respuesta: resp[i.id].respuesta!, observacion: resp[i.id].observacion }] : [],
      ),
    };
    const result = auditSchema.safeParse(input);
    const errs: Record<string, string> = result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
    if (faltan > 0) errs.respuestas = `Falta responder ${faltan} ítem${faltan === 1 ? '' : 's'}`;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    create.mutate(input);
  };

  return (
    <section className="space-y-6">
      <Link to={f.ruta} className={buttonClass('secondary')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {formulario === 'frente' ? 'Volver a Frentes' : 'Volver a Visitas'}
      </Link>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold text-slate-900">Nueva · {f.titulo}</h1>
        <p className="text-sm text-slate-600">{f.codigo}</p>
      </div>
      {(people.isError || items.isError) && <Aviso tono="rojo">{errorMessage(people.error ?? items.error)}</Aviso>}
      {items.isLoading && <EmptyState tone="loading" title="Cargando el formulario…" />}

      <form onSubmit={submit} noValidate className="space-y-6">
        <div className={CARD + ' grid gap-4 md:grid-cols-2'}>
          <Input label="Fecha" type="date" max={todayISO()} value={v.fecha} error={errors.fecha} onChange={(e) => set('fecha', e.target.value)} />
          <Input label={f.lugar} maxLength={200} value={v.lugar} error={errors.lugar} onChange={(e) => set('lugar', e.target.value)} />
          <Select label={formulario === 'frente' ? 'Supervisor' : 'Supervisor responsable'} options={options('Sin especificar')} value={v.supervisor_id} onChange={(e) => set('supervisor_id', e.target.value)} />
          <Select label="Técnico de Seguridad e Higiene" options={options('Sin especificar')} value={v.tecnico_id} onChange={(e) => set('tecnico_id', e.target.value)} />
          {formulario === 'frente' && (
            <>
              <Select label="Capataz" options={options('Sin especificar')} value={v.capataz_id} onChange={(e) => set('capataz_id', e.target.value)} />
              <Input label="Contrato" maxLength={200} value={v.contrato} onChange={(e) => set('contrato', e.target.value)} />
            </>
          )}
          {formulario === 'visita' && (
            <label className="block text-sm md:col-span-2">
              <span className={LABEL}>Detalle de la actividad</span>
              <textarea className={TEXTAREA_CLASS} rows={3} maxLength={2000} value={v.detalle} onChange={(e) => set('detalle', e.target.value)} />
            </label>
          )}
        </div>

        {[...bloques.entries()].map(([orden, b]) => (
          <fieldset key={orden} className={CARD + ' space-y-3'}>
            <legend className="sr-only">{b.nombre ?? 'Puntos'}</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">{b.nombre ? `${orden}. ${b.nombre}` : 'Descripción de los puntos'}</h2>
              <Button variant="secondary" onClick={() => b.items.forEach((i) => setItem(i.id, { respuesta: 'na' }))}>
                Todo {f.respuestas.na}
              </Button>
            </div>
            <ul className="divide-y divide-slate-100">
              {b.items.map((i) => (
                <li key={i.id} className="space-y-2 py-3">
                  <p className="text-sm text-slate-900">
                    {i.codigo && <span className="mr-2 font-mono text-slate-500">{i.codigo}</span>}
                    {i.texto}
                  </p>
                  <div role="radiogroup" aria-label={i.texto} className="flex flex-wrap gap-2">
                    {(['si', 'no', 'na'] as const).map((r) => (
                      <label
                        key={r}
                        className={
                          'flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm sm:min-h-9 ' +
                          (resp[i.id]?.respuesta === r ? 'border-brand-500 bg-brand-50 font-semibold text-brand-900' : 'border-slate-300 text-slate-700')
                        }
                      >
                        <input
                          type="radio"
                          name={`r-${i.id}`}
                          className="accent-brand-700"
                          checked={resp[i.id]?.respuesta === r}
                          onChange={() => setItem(i.id, { respuesta: r })}
                        />
                        {f.respuestas[r]}
                      </label>
                    ))}
                  </div>
                  <Input
                    aria-label={`${f.campoObs} de ${i.codigo ?? i.texto}`}
                    placeholder={f.campoObs}
                    maxLength={1000}
                    value={resp[i.id]?.observacion ?? ''}
                    onChange={(e) => setItem(i.id, { observacion: e.target.value })}
                  />
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
        {errors.respuestas && <Aviso tono="rojo">{errors.respuestas}</Aviso>}

        <div className={CARD + ' space-y-4'}>
          {formulario === 'visita' && (
            <label className="block text-sm">
              <span className={LABEL}>Observaciones</span>
              <textarea className={TEXTAREA_CLASS} rows={4} maxLength={2000} value={v.observaciones} onChange={(e) => set('observaciones', e.target.value)} />
            </label>
          )}
          <Input label={f.firmante} maxLength={200} value={v.realizado_por} error={errors.realizado_por} onChange={(e) => set('realizado_por', e.target.value)} />
          <div>
            <span className={LABEL}>Firma</span>
            {v.firma_png ? (
              <div className="space-y-2">
                <img src={v.firma_png} alt="Firma cargada" className="max-h-32 rounded-md border border-slate-200" />
                <Button variant="secondary" onClick={() => set('firma_png', '')}>
                  Volver a firmar
                </Button>
              </div>
            ) : (
              <SignaturePad saving={false} onSave={(png) => set('firma_png', png)} />
            )}
            {errors.firma_png && <span className="mt-1 block text-xs text-red-600">{errors.firma_png}</span>}
          </div>
        </div>

        {create.isError && <Aviso tono="rojo">{errorMessage(create.error)}</Aviso>}
        <Button type="submit" loading={create.isPending}>
          Guardar y firmar
        </Button>
      </form>
    </section>
  );
}
