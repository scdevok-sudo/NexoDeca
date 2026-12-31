/**
 * ConsultasPage.tsx — Sugerencias y reclamos (F12). Ruta: /comunicaciones · cualquier usuario.
 * PERMISOS: "Ingresos" lo muestra a Gerente y Resp. de SyH; la base no se lo entrega a nadie más.
 */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../auth/useAuth';
import { Aviso } from '../../components/ui/Aviso';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { errorMessage } from '../../lib/apiError';
import { AREAS } from '../../lib/constants';
import { listPeopleOptions } from '../ops/api';
import {
  DERIVACIONES,
  ESTADOS,
  TIPOS,
  consultaSchema,
  crearConsulta,
  gestionarConsulta,
  ingresos,
  misConsultas,
  type Gestion,
  type Ingreso,
  type MiConsulta,
} from './api';
import { CardsSkeleton } from '../../components/ui/Skeleton';

const CARD = 'space-y-2 rounded-lg border border-slate-200 bg-white p-4 shadow-card';
const AREA =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500';
const LABEL = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600';
const TONO = { recibida: 'warning', en_tratamiento: 'neutral', cerrada: 'success' } as const;

const AREA_OPCIONES = AREAS.map((a) => ({ value: a, label: a }));

const opciones = (mapa: Record<string, string>, vacio?: string) => [
  ...(vacio ? [{ value: '', label: vacio }] : []),
  ...Object.entries(mapa).map(([value, label]) => ({ value, label })),
];

export function ConsultasPage() {
  const { user } = useAuth();
  const gestiona = user?.rol === 'gerente' || user?.rol === 'responsable_sht';
  const [vista, setVista] = useState<'ingresos' | 'mias'>(gestiona ? 'ingresos' : 'mias');
  const [nueva, setNueva] = useState(false);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900">Consultas</h1>
          <p className="text-sm text-slate-600">
            Sugerencias y reclamos. Quién los cargó lo ven solo el Gerente y el Responsable de Seguridad e Higiene.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {gestiona && (
            <>
              <Button aria-pressed={vista === 'ingresos'} variant={vista === 'ingresos' ? 'tonal' : 'secondary'} onClick={() => setVista('ingresos')}>
                Ingresos
              </Button>
              <Button aria-pressed={vista === 'mias'} variant={vista === 'mias' ? 'tonal' : 'secondary'} onClick={() => setVista('mias')}>
                Las mías
              </Button>
            </>
          )}
          <Button onClick={() => setNueva(true)}>
            Nueva consulta
          </Button>
        </div>
      </div>

      {vista === 'ingresos' ? <Ingresos /> : <Mias />}

      <Modal open={nueva} title="Nueva consulta" onClose={() => setNueva(false)}>
        {nueva && (
          <NuevaForm
            onDone={() => {
              setNueva(false);
              setVista('mias');
            }}
          />
        )}
      </Modal>
    </section>
  );
}

function Cabecera({ c }: { c: MiConsulta }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <Badge tone={TONO[c.estado]}>{ESTADOS[c.estado]}</Badge>
      <span className="font-semibold text-slate-700">{TIPOS[c.tipo]}</span>
      <span>Para {c.area}</span>
      <span>{new Date(c.created_at).toLocaleDateString('es-AR')}</span>
    </div>
  );
}

function Mias() {
  const list = useQuery({ queryKey: ['consultas', 'mias'], queryFn: misConsultas });
  if (list.isLoading) return <CardsSkeleton />;
  if (list.isError) return <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />;
  if (!list.data?.length) return <EmptyState title="Todavía no cargaste ninguna consulta" />;
  return (
    <ul className="space-y-3">
      {list.data.map((c) => (
        <li key={c.id} className={CARD}>
          <Cabecera c={c} />
          <p className="whitespace-pre-line text-sm text-slate-900">{c.texto}</p>
          {c.respuesta && (
            <div className="rounded-md bg-slate-50 p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Respuesta</p>
              <p className="whitespace-pre-line text-slate-900">{c.respuesta}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Ingresos() {
  const list = useQuery({ queryKey: ['consultas', 'ingresos'], queryFn: ingresos });
  const [estado, setEstado] = useState('');
  const [tipo, setTipo] = useState('');
  const [area, setArea] = useState('');
  const [abierta, setAbierta] = useState<Ingreso | null>(null);

  if (list.isLoading) return <CardsSkeleton />;
  if (list.isError) return <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />;
  const rows = (list.data ?? []).filter(
    (c) => (!estado || c.estado === estado) && (!tipo || c.tipo === tipo) && (!area || c.area === area),
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <Select label="Área" value={area} onChange={(e) => setArea(e.target.value)} options={[{ value: '', label: 'Todas' }, ...AREA_OPCIONES]} />
        <Select label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)} options={opciones(ESTADOS, 'Todos')} />
        <Select label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} options={opciones(TIPOS, 'Todos')} />
      </div>
      {!rows.length ? (
        <EmptyState title="No hay consultas con ese filtro" />
      ) : (
        <ul className="space-y-3">
          {rows.map((c) => (
            <li key={c.id} className={CARD}>
              <Cabecera c={c} />
              <p className="whitespace-pre-line text-sm text-slate-900">{c.texto}</p>
              <p className="text-xs text-slate-500">
                Cargó: {c.autor_nombre}
                {c.derivacion && ` · Derivada a ${DERIVACIONES[c.derivacion]}`}
                {c.responsable_nombre && ` · Responsable: ${c.responsable_nombre}`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setAbierta(c)}>
                  Gestionar
                </Button>
                {c.derivacion && <CopiarSinAutor c={c} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={Boolean(abierta)} title="Gestionar consulta" onClose={() => setAbierta(null)}>
        {abierta && <GestionForm c={abierta} onDone={() => setAbierta(null)} />}
      </Modal>
    </div>
  );
}

/**
 * REGLA DE NEGOCIO (reunión 08/12): al derivar (sobre todo a RRHH) no se propaga quién cargó el reclamo.
 * Esto copia solo el tipo, la fecha y el texto, para pasárselo a quien lo recibe sin el nombre del autor.
 */
function CopiarSinAutor({ c }: { c: Ingreso }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = () => {
    const texto = `${TIPOS[c.tipo]} del ${new Date(c.created_at).toLocaleDateString('es-AR')}:\n${c.texto}`;
    void navigator.clipboard.writeText(texto).then(() => {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    });
  };
  return (
    <Button variant="secondary" onClick={copiar}>
      {copiado ? 'Copiado' : 'Copiar texto sin el nombre de quien cargó'}
    </Button>
  );
}

function NuevaForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<MiConsulta['tipo']>('sugerencia');
  const [area, setArea] = useState('');
  const [texto, setTexto] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const crear = useMutation({
    mutationFn: crearConsulta,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['consultas'] });
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = consultaSchema.safeParse({ tipo, area, texto });
    setInvalid(result.success ? null : result.error.issues[0].message);
    if (result.success) crear.mutate(result.data);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Select label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as MiConsulta['tipo'])} options={opciones(TIPOS)} />
      <Select
        label="Área destino"
        value={area}
        onChange={(e) => setArea(e.target.value)}
        options={[{ value: '', label: 'Elegí el área' }, ...AREA_OPCIONES]}
      />
      <label className="block text-sm">
        <span className={LABEL}>Detalle</span>
        <textarea className={AREA} rows={5} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <p className="text-xs text-slate-500">
        No es anónima: tu nombre lo ven solo el Gerente y el Responsable de Seguridad e Higiene.
      </p>
      {(invalid || crear.isError) && <Aviso tono="rojo">{invalid ?? errorMessage(crear.error)}</Aviso>}
      <Button type="submit" className="w-full" loading={crear.isPending}>
        Enviar
      </Button>
    </form>
  );
}

function GestionForm({ c, onDone }: { c: Ingreso; onDone: () => void }) {
  const qc = useQueryClient();
  const personas = useQuery({ queryKey: ['ops', 'people'], queryFn: listPeopleOptions });
  const [v, setV] = useState<Gestion>({
    estado: c.estado,
    derivacion: c.derivacion ?? '',
    responsable_id: c.responsable_id ?? '',
    respuesta: c.respuesta ?? '',
  });
  const guardar = useMutation({
    mutationFn: () => gestionarConsulta(c.id, v),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['consultas'] });
      onDone();
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        guardar.mutate();
      }}
      className="space-y-4"
    >
      <p className="whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-900">{c.texto}</p>
      <Select
        label="Estado"
        value={v.estado}
        onChange={(e) => setV({ ...v, estado: e.target.value as Gestion['estado'] })}
        options={opciones(ESTADOS)}
      />
      <Select
        label="Derivar a"
        value={v.derivacion}
        onChange={(e) => setV({ ...v, derivacion: e.target.value })}
        options={opciones(DERIVACIONES, 'Sin derivar')}
      />
      <Select
        label="Responsable"
        value={v.responsable_id}
        onChange={(e) => setV({ ...v, responsable_id: e.target.value })}
        options={[{ value: '', label: 'Sin asignar' }, ...(personas.data ?? []).map((p) => ({ value: p.id, label: p.nombre }))]}
      />
      <label className="block text-sm">
        <span className={LABEL}>Respuesta (la ve quien cargó)</span>
        <textarea
          className={AREA}
          rows={4}
          maxLength={2000}
          value={v.respuesta}
          onChange={(e) => setV({ ...v, respuesta: e.target.value })}
        />
      </label>
      {guardar.isError && <Aviso tono="rojo">{errorMessage(guardar.error)}</Aviso>}
      <Button type="submit" className="w-full" loading={guardar.isPending}>
        Guardar
      </Button>
    </form>
  );
}
