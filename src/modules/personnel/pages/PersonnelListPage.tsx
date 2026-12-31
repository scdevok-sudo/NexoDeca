/**
 * pages/PersonnelListPage.tsx — Listado y búsqueda de personal.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - Capacitador: solo lectura de datos, pero puede elegir personas y asignarles cursos online.
 *  - Ruta: /personnel · roles: gerente, capacitador
 */

import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { buttonClass } from '../../../components/ui/styles';
import { useAuth } from '../../../auth/useAuth';
import { errorMessage } from '../../../lib/apiError';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { Pagination } from '../../../components/ui/Pagination';
import { AssignCourseModal } from '../../courses';
import { PersonForm } from '../components/PersonForm';
import { PersonnelFilters } from '../components/PersonnelFilters';
import { PersonnelImportModal } from '../components/PersonnelImportModal';
import { PersonnelTable } from '../components/PersonnelTable';
import { useDeactivatePerson, useListPersonnel } from '../hooks';
import { TIPOS_CONTRATO, type Person, type PersonnelFilters as Filters } from '../types';
import { Aviso } from '../../../components/ui/Aviso';
import { TableSkeleton } from '../../../components/ui/Skeleton';

const ESTADOS = ['activos', 'inactivos', 'todos'] as const;
const ORDENES = ['apellido_nombre', 'fecha_ingreso'] as const;

function readFilters(params: URLSearchParams): Filters {
  const estado = params.get('estado');
  const orden = params.get('orden');
  const page = Number(params.get('page') ?? '1');
  return {
    dni: params.get('dni') || undefined,
    q: params.get('q') || undefined,
    puestoId: params.get('puesto') || undefined,
    tipoContrato: TIPOS_CONTRATO.find((t) => t === params.get('contrato')),
    estado: ESTADOS.find((e) => e === estado),
    orden: ORDENES.find((o) => o === orden),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

function writeFilters(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.dni) p.set('dni', f.dni);
  if (f.q) p.set('q', f.q);
  if (f.puestoId) p.set('puesto', f.puestoId);
  if (f.tipoContrato) p.set('contrato', f.tipoContrato);
  if (f.estado && f.estado !== 'activos') p.set('estado', f.estado);
  if (f.orden && f.orden !== 'apellido_nombre') p.set('orden', f.orden);
  if (f.page > 1) p.set('page', String(f.page));
  return p;
}

export function PersonnelListPage() {
  const { user } = useAuth();
  const canEdit = user?.rol === 'gerente';
  // PERMISOS: asignan cursos online el Gerente y el Capacitador (assign_course, 0037).
  const canAssign = user?.rol === 'gerente' || user?.rol === 'capacitador';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const paramsKey = params.toString();
  // Memo por el string de la URL: mismo filtro → mismo objeto (no resetea el form ni re-dispara la query).
  const filters = useMemo(() => readFilters(new URLSearchParams(paramsKey)), [paramsKey]);

  const list = useListPersonnel(filters);
  const deactivate = useDeactivatePerson();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [toDeactivate, setToDeactivate] = useState<Person | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [elegidas, setElegidas] = useState<ReadonlySet<string>>(new Set());
  const [asignando, setAsignando] = useState(false);
  const toggle = (p: Person) =>
    setElegidas((prev) => {
      const next = new Set(prev);
      if (!next.delete(p.id)) next.add(p.id);
      return next;
    });
  const activasDeLaPagina = (list.data?.data ?? []).filter((p) => p.activo);

  const confirmDeactivate = async () => {
    if (!toDeactivate) return;
    setActionError(null);
    try {
      await deactivate.mutateAsync([toDeactivate.id]);
      setToDeactivate(null);
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1"><h1 className="text-xl font-semibold text-slate-900">Personal</h1><p className="text-sm text-slate-600">Legajo del personal de Deca: puesto, ingreso y estado. Entrá a una persona para ver su historial de capacitaciones.</p></div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Link to="/personnel/accesos" className={buttonClass('secondary')}>
              Accesos y contraseñas
            </Link>
            <Button variant="secondary" onClick={() => setImporting(true)}>
              Importar planilla
            </Button>
            <Button onClick={() => setCreating(true)}>Nueva persona</Button>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
        <PersonnelFilters value={filters} onChange={(f) => setParams(writeFilters(f))} />
      </div>

      {canAssign && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3 shadow-card">
          <p className="text-sm text-slate-700">
            {elegidas.size ? `${elegidas.size} persona${elegidas.size === 1 ? '' : 's'} elegida${elegidas.size === 1 ? '' : 's'}` : 'Marcá personas para asignarles un curso online'}
          </p>
          <Button
            variant="secondary"
            disabled={!activasDeLaPagina.length}
            onClick={() => setElegidas((prev) => new Set([...prev, ...activasDeLaPagina.map((p) => p.id)]))}
          >
            Elegir las de esta página
          </Button>
          <Button variant="secondary" disabled={!elegidas.size} onClick={() => setElegidas(new Set())}>
            Limpiar
          </Button>
          <Button disabled={!elegidas.size} onClick={() => setAsignando(true)}>
            Asignar curso
          </Button>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-2">
        {list.isLoading ? (
          <TableSkeleton rows={8} columns={7} />
        ) : list.isError ? (
          <EmptyState tone="error" title="No se pudo cargar el personal" description={errorMessage(list.error)} />
        ) : (
          <>
            <PersonnelTable
              rows={list.data?.data ?? []}
              canEdit={canEdit}
              onDeactivate={setToDeactivate}
              selected={canAssign ? elegidas : undefined}
              onToggle={canAssign ? toggle : undefined}
            />
            <Pagination
              page={filters.page}
              total={list.data?.total ?? 0}
              onChange={(page) => setParams(writeFilters({ ...filters, page }))}
            />
          </>
        )}
      </div>

      {canAssign && (
        <AssignCourseModal
          open={asignando}
          personIds={[...elegidas]}
          onClose={() => setAsignando(false)}
          onAssigned={() => setElegidas(new Set())}
        />
      )}

      {canEdit && (
        <>
          <Modal open={creating} title="Nueva persona" onClose={() => setCreating(false)}>
            <PersonForm
              onCancel={() => setCreating(false)}
              onSaved={(p) => {
                setCreating(false);
                navigate(`/personnel/${p.id}`);
              }}
            />
          </Modal>

          <PersonnelImportModal open={importing} onClose={() => setImporting(false)} />

          <Modal open={Boolean(toDeactivate)} title="Desactivar persona" onClose={() => setToDeactivate(null)}>
            <p className="text-sm text-slate-700">
              {toDeactivate?.apellido}, {toDeactivate?.nombre} no va a poder sumarse a capacitaciones nuevas. Su
              historial sigue visible y se puede reactivar desde su ficha.
            </p>
            {actionError && (
              <Aviso tono="rojo" className="mt-2" role="alert">
                {actionError}
              </Aviso>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setToDeactivate(null)}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={() => void confirmDeactivate()} disabled={deactivate.isPending}>
                Desactivar
              </Button>
            </div>
          </Modal>
        </>
      )}
    </section>
  );
}
