/**
 * components/PersonDetail.tsx — Contenido de la ficha de la persona: datos, acciones, certificados y OPS.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Lo usan la página /personnel/:id y el popup de Vencimientos (M8).
 */

import { buttonClass } from '../../../components/ui/styles';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../auth/useAuth';
import { ApiError, errorMessage } from '../../../lib/apiError';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Modal } from '../../../components/ui/Modal';
import { PersonCertificatesPanel } from '../../certificates';
import { AssignCourseModal } from '../../courses';
import { PersonOpsPanel } from '../../ops';
import { PersonForm } from './PersonForm';
import { formatDate } from './PersonnelTable';
import { useGetPerson } from '../hooks';
import { PersonAccessPanel } from '../pages/AccessPage';
import { CardsSkeleton } from '../../../components/ui/Skeleton';

interface Props {
  id: string;
  /** En un popup, el acceso se gestiona en otro popup encima: navegar haría perder la pantalla de abajo. */
  enPopup?: boolean;
}

export function PersonDetail({ id, enPopup = false }: Props) {
  const { user } = useAuth();
  const canEdit = user?.rol === 'gerente';
  const person = useGetPerson(id);
  const [editing, setEditing] = useState(false);
  const [asignando, setAsignando] = useState(false);
  const [accesos, setAccesos] = useState(false);
  // PERMISOS: asignan cursos online el Gerente y el Capacitador (assign_course, 0037).
  const canAssign = user?.rol === 'gerente' || user?.rol === 'capacitador';

  if (person.isLoading) return <CardsSkeleton lines={4} />;
  if (person.isError || !person.data) {
    const notFound = person.error instanceof ApiError && person.error.status === 404;
    return <EmptyState title={notFound ? 'La persona no existe' : 'No se pudo cargar la ficha'} description={notFound ? undefined : errorMessage(person.error)} />;
  }

  const p = person.data;
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
        {editing ? (
          <PersonForm person={p} onCancel={() => setEditing(false)} onSaved={() => setEditing(false)} />
        ) : (
          <>
            <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
              <div>
                <h1 className="text-xl font-semibold text-slate-900">
                  {p.apellido}, {p.nombre}
                </h1>
                <Badge tone={p.activo ? 'success' : 'neutral'}>{p.activo ? 'Activo' : 'Inactivo'}</Badge>
              </div>
              {canEdit && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Editar
                </Button>
              )}
            </div>
            <dl className="mt-4 grid gap-3 text-sm md:grid-cols-3">
              <div>
                <dt className="text-slate-500">DNI</dt>
                <dd>{p.dni}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Puesto actual</dt>
                <dd>{p.puestoNombre ?? 'Sin asignar'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Área</dt>
                <dd>{p.area}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Contrato</dt>
                <dd>{p.tipoContrato ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Fecha de ingreso</dt>
                <dd>{formatDate(p.fechaIngreso)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="break-all">{p.email ?? '—'}</dd>
              </div>
            </dl>
          </>
        )}
      </div>

      {canAssign && p.activo && (
        <div>
          <Button variant="secondary" onClick={() => setAsignando(true)}>
            Asignar curso online
          </Button>
          <AssignCourseModal open={asignando} personIds={[p.id]} onClose={() => setAsignando(false)} />
        </div>
      )}

      {canEdit &&
        (enPopup ? (
          <div>
            <Button variant="secondary" onClick={() => setAccesos(true)}>
              Crear acceso o resetear contraseña
            </Button>
            <Modal open={accesos} title="Accesos y contraseñas" onClose={() => setAccesos(false)}>
              <PersonAccessPanel person={p} />
            </Modal>
          </div>
        ) : (
          <Link to={`/personnel/accesos?dni=${p.dni}`} className={buttonClass('secondary')}>
            Crear acceso o resetear contraseña
          </Link>
        ))}

      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
        <h2 className="mb-3 font-medium text-slate-900">Certificados</h2>
        <PersonCertificatesPanel personId={p.id} />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-card p-4">
        <h2 className="mb-3 font-medium text-slate-900">Observaciones preventivas (OPS)</h2>
        <PersonOpsPanel personId={p.id} />
      </div>
    </div>
  );
}
