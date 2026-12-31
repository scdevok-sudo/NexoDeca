/**
 * ProceduresPage.tsx — Consulta de procedimientos (F7). Ruta: /procedimientos · los cinco roles.
 * PERMISOS: lectura por RLS; publicar solo el Gerente (RPC publish_procedure, 0034).
 * REGLA DE NEGOCIO: el documento no se sube; se enlaza el directorio compartido de Drive.
 */
import { useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../auth/useAuth';
import { Aviso } from '../../components/ui/Aviso';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Table, type Column } from '../../components/ui/Table';
import { buttonClass } from '../../components/ui/styles';
import { errorMessage } from '../../lib/apiError';
import { todayISO } from '../../lib/dates';
import { listProcedures, procedureSchema, publishProcedure, type Procedure, type ProcedureInput } from './api';
import { TableSkeleton } from '../../components/ui/Skeleton';

const VACIO = (): ProcedureInput => ({ codigo: '', titulo: '', version: '', fecha: todayISO(), drive_url: '' });

export function ProceduresPage() {
  const { user } = useAuth();
  const canEdit = user?.rol === 'gerente';
  const list = useQuery({ queryKey: ['procedures'], queryFn: listProcedures });
  const [form, setForm] = useState<ProcedureInput | null>(null);

  const columns: Column<Procedure>[] = [
    { header: 'Código', mono: true, render: (p) => p.codigo },
    { header: 'Título', render: (p) => p.titulo },
    { header: 'Versión', render: (p) => p.version },
    { header: 'Fecha', render: (p) => p.fecha.split('-').reverse().join('/') },
    {
      header: 'Documento',
      actions: true,
      render: (p) =>
        p.drive_url ? (
          <a href={p.drive_url} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Abrir en Drive
          </a>
        ) : (
          <span className="text-sm text-slate-500">Sin enlace</span>
        ),
    },
  ];
  if (canEdit) {
    columns.push({
      header: 'Acciones',
      actions: true,
      render: (p) => (
        <Button
          variant="secondary"
          onClick={() => setForm({ codigo: p.codigo, titulo: p.titulo, version: '', fecha: todayISO(), drive_url: p.drive_url ?? '' })}
        >
          Nueva versión
        </Button>
      ),
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-slate-900">Procedimientos</h1>
          <p className="text-sm text-slate-600">Versión vigente de cada procedimiento. El documento está en el Drive compartido.</p>
        </div>
        {canEdit && <Button onClick={() => setForm(VACIO())}>Nuevo procedimiento</Button>}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-card">
        {list.isLoading ? (
          <TableSkeleton columns={4} />
        ) : list.isError ? (
          <EmptyState tone="error" title="No se pudieron cargar" description={errorMessage(list.error)} />
        ) : (
          <Table rows={list.data ?? []} rowKey={(p) => p.id} columns={columns} emptyText="Todavía no hay procedimientos cargados" />
        )}
      </div>

      <Modal open={Boolean(form)} title={form?.codigo ? 'Nueva versión' : 'Nuevo procedimiento'} onClose={() => setForm(null)}>
        {form && <PublishForm initial={form} onDone={() => setForm(null)} />}
      </Modal>
    </section>
  );
}

function PublishForm({ initial, onDone }: { initial: ProcedureInput; onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState(initial);
  const [invalid, setInvalid] = useState<string | null>(null);
  const publish = useMutation({
    mutationFn: publishProcedure,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['procedures'] });
      onDone();
    },
  });
  const field = (key: keyof ProcedureInput) => ({
    value: v[key],
    onChange: (e: { target: { value: string } }) => setV({ ...v, [key]: e.target.value }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = procedureSchema.safeParse(v);
    setInvalid(result.success ? null : result.error.issues[0].message);
    if (result.success) publish.mutate(v);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Input label="Código" maxLength={40} {...field('codigo')} />
      <Input label="Título" maxLength={200} {...field('titulo')} />
      <Input label="Versión" maxLength={20} {...field('version')} />
      <Input label="Fecha" type="date" {...field('fecha')} />
      <Input label="Enlace al directorio de Drive" type="url" placeholder="https://drive.google.com/..." {...field('drive_url')} />
      <p className="text-xs text-slate-500">Si el código ya existe, la versión anterior queda como superada.</p>
      {(invalid || publish.isError) && <Aviso tono="rojo">{invalid ?? errorMessage(publish.error)}</Aviso>}
      <div className="flex justify-end">
        <Button type="submit" loading={publish.isPending}>
          Publicar
        </Button>
      </div>
    </form>
  );
}
