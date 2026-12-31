/**
 * pages/PersonnelDetailPage.tsx — Ficha de la persona + historial de certificados.
 * Módulo: M2 · Gestión de Personal (spec §2)
 *
 * Qué tiene que hacer:
 *  - Embeber PersonDetail (datos, PersonCertificatesPanel de M7 y OPS).
 *  - Ruta: /personnel/:id · roles: gerente, capacitador
 */

import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { buttonClass } from '../../../components/ui/styles';
import { PersonDetail } from '../components/PersonDetail';

export function PersonnelDetailPage() {
  const { id = '' } = useParams();

  return (
    <section className="space-y-6">
      <Link to="/personnel" className={buttonClass('secondary')}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a Personal
      </Link>
      <PersonDetail id={id} />
    </section>
  );
}
