/**
 * pages/OpsNewPage.tsx — Alta de una OPS. Ruta: /ops/new · todos los roles menos el Operario.
 * PERMISOS: la RPC create_op verifica el rol y valida todo.
 */
import { useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { supabase } from '../../../lib/supabase';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { CHECKBOX_CLASS, TEXTAREA_CLASS, buttonClass } from '../../../components/ui/styles';
import { errorMessage } from '../../../lib/apiError';
import { todayISO } from '../../../lib/dates';
import { createOp, listBehaviorGroups, listPeopleOptions } from '../api';
import { opSchema, type OpInput } from '../schemas';

const vacio = (): OpInput => ({
  fecha: todayISO(),
  tipo: 'negativa',
  observado_id: '',
  supervisor_id: '',
  estado: 'abierta',
  responsable_id: '',
  obra: '',
  tarea: '',
  observacion: '',
  accion_inmediata: '',
  accion_correctiva: '',
  medida_preventiva: '',
  plazo: '',
  conductas: [],
});

const AREAS = [
  ['observacion', 'Observación'],
  ['accion_inmediata', 'Acción correctiva inmediata'],
  ['accion_correctiva', 'Acción correctiva'],
  ['medida_preventiva', 'Medida preventiva'],
] as const;

export function OpsNewPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const [v, setV] = useState<OpInput>(vacio);
  const [supervisorEditado, setSupervisorEditado] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const people = useQuery({ queryKey: ['ops', 'people'], queryFn: listPeopleOptions });
  const groups = useQuery({ queryKey: ['ops', 'behaviors'], queryFn: listBehaviorGroups });
  // Un Supervisor que carga una OPS queda como supervisor a cargo por defecto (editable: puede cargarla otro por él).
  const miPersona = useQuery({
    queryKey: ['ops', 'mi-persona', user?.id],
    enabled: user?.rol === 'supervisor',
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('personnel_id').eq('id', user?.id ?? '').maybeSingle();
      return (data?.personnel_id as string | null) ?? null;
    },
  });
  const create = useMutation({
    mutationFn: createOp,
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ['ops'] });
      navigate(`/ops/${id}`, { replace: true });
    },
  });

  const personaId = miPersona.data;
  const hayPersona = !!personaId && (people.data ?? []).some((p) => p.id === personaId);
  const supervisorId = supervisorEditado ? v.supervisor_id : hayPersona ? personaId! : '';

  const set = <K extends keyof OpInput>(key: K, value: OpInput[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const options = (primera: string) =>
    [{ value: '', label: primera }].concat((people.data ?? []).map((p) => ({ value: p.id, label: p.nombre })));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // REGLA DE NEGOCIO: una OPS que se carga cerrada no lleva responsable ni plazo (create_op los descarta igual).
    const sinSeguimiento = v.estado === 'cerrada' ? { responsable_id: '', plazo: '' } : {};
    const datos = { ...v, ...sinSeguimiento, supervisor_id: supervisorId };
    const result = opSchema.safeParse(datos);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    create.mutate(datos);
  };

  return (
    <section className="space-y-6">
      <Link to="/ops" className={buttonClass('secondary')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a OPS
      </Link>
      <h1 className="text-xl font-semibold text-slate-900">Nueva OPS</h1>
      {(people.isError || groups.isError) && <Aviso tono="rojo">{errorMessage(people.error ?? groups.error)}</Aviso>}

      <form onSubmit={submit} noValidate className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-card md:grid-cols-2">
        <Input label="Fecha" type="date" max={todayISO()} value={v.fecha} error={errors.fecha} onChange={(e) => set('fecha', e.target.value)} />
        <Select
          label="Tipo"
          value={v.tipo}
          onChange={(e) => set('tipo', e.target.value as OpInput['tipo'])}
          options={[
            { value: 'negativa', label: 'Negativa (desvío)' },
            { value: 'positiva', label: 'Positiva' },
          ]}
        />
        <Input label="Obra / proyecto" maxLength={200} value={v.obra} error={errors.obra} onChange={(e) => set('obra', e.target.value)} />
        <Input label="Tarea" maxLength={200} value={v.tarea} error={errors.tarea} onChange={(e) => set('tarea', e.target.value)} />
        <Select label="Persona observada" options={options('Elegí una persona')} value={v.observado_id} error={errors.observado_id} onChange={(e) => set('observado_id', e.target.value)} />
        <Select label="Supervisor a cargo (opcional)" options={options('Sin especificar')} value={supervisorId} onChange={(e) => { setSupervisorEditado(true); set('supervisor_id', e.target.value); }} />

        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Conductas observadas</legend>
          <div className="space-y-4">
            {(groups.data ?? []).map((g) => (
              <div key={g.id}>
                <p className="mb-1 text-sm font-semibold text-slate-900">{g.nombre}</p>
                <div className="grid grid-cols-2 gap-x-4 lg:grid-cols-3">
                {g.op_behaviors.map((b) => (
                  <label key={b.id} className="flex min-h-11 items-center gap-2 text-sm text-slate-700 sm:min-h-8">
                    <input
                      type="checkbox"
                      className={CHECKBOX_CLASS}
                      checked={v.conductas.includes(b.id)}
                      onChange={(e) =>
                        set('conductas', e.target.checked ? [...v.conductas, b.id] : v.conductas.filter((x) => x !== b.id))
                      }
                    />
                    {b.nombre}
                  </label>
                ))}
                </div>
              </div>
            ))}
          </div>
          {errors.conductas && <p className="mt-1 text-xs text-red-600">{errors.conductas}</p>}
        </fieldset>

        {AREAS.map(([key, label]) => (
          <label key={key} className="block text-sm md:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">{label}</span>
            <textarea rows={3} maxLength={2000} className={TEXTAREA_CLASS} value={v[key]} onChange={(e) => set(key, e.target.value)} />
            {errors[key] && <span className="mt-1 block text-xs text-red-600">{errors[key]}</span>}
          </label>
        ))}

        <div className="md:col-span-2 md:w-1/2 md:pr-2">
          <Select
            label="¿Queda abierta o cerrada?"
            value={v.estado}
            error={errors.estado}
            onChange={(e) => set('estado', e.target.value as OpInput['estado'])}
            options={[
              { value: 'abierta', label: 'Abierta (necesita seguimiento)' },
              { value: 'cerrada', label: 'Cerrada' },
            ]}
          />
        </div>
        {v.estado === 'abierta' && (
          <>
            <Select label="Responsable del seguimiento" options={options('Sin asignar')} value={v.responsable_id} onChange={(e) => set('responsable_id', e.target.value)} />
            <Input label="Plazo de seguimiento" type="date" min={v.fecha} value={v.plazo} error={errors.plazo} onChange={(e) => set('plazo', e.target.value)} />
          </>
        )}

        {Object.keys(errors).length > 0 && (
          <Aviso tono="rojo" className="md:col-span-2">
            Revisá los campos marcados.
          </Aviso>
        )}
        {create.isError && (
          <Aviso tono="rojo" className="md:col-span-2">
            {errorMessage(create.error)}
          </Aviso>
        )}
        <div className="flex justify-end md:col-span-2">
          <Button type="submit" loading={create.isPending}>
            Guardar OPS
          </Button>
        </div>
      </form>
    </section>
  );
}
