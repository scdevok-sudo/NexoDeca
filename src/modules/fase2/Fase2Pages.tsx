/**
 * modules/fase2/Fase2Pages.tsx — Páginas placeholder de los módulos de Fase 2 (sin datos, sin Supabase).
 * REGLA DE NEGOCIO: acá queda solo lo que todavía no se construyó (estructura visible para el cliente).
 */

import { HardHat, History, MessageSquare, ShieldCheck, UserCheck, Wrench } from 'lucide-react';
import { PhasePlaceholder } from '../../components/ui/PhasePlaceholder';

export function EquiposPage() {
  return <PhasePlaceholder title="Equipos" icon={Wrench} description="Inspecciones de equipos con código QR." />;
}
export function ConsultasPage() {
  return <PhasePlaceholder title="Consultas" icon={MessageSquare} description="Canal de consultas del personal." />;
}
export function HistorialPage() {
  return <PhasePlaceholder title="Historial" icon={History} description="Historial de inspecciones y actividad." />;
}

// REGLA DE NEGOCIO: sin campos ni checklist hasta que Deca mande los formularios reales (no inventar).
// TODO(consultar a Santi): completar cada una con el motor de checklist cuando lleguen las plantillas.
function EnConstruccion({ title, icon }: { title: string; icon: typeof HardHat }) {
  return (
    <PhasePlaceholder
      title={title}
      icon={icon}
      heading="En construcción"
      description="A la espera de la plantilla de Deca."
    />
  );
}
export function FrentesPage() {
  return <EnConstruccion title="Auditorías de frentes de trabajo" icon={HardHat} />;
}
export function VisitasPage() {
  return <EnConstruccion title="Visitas gerenciales" icon={UserCheck} />;
}
export function InspeccionesPage() {
  return <EnConstruccion title="Inspecciones de seguridad" icon={ShieldCheck} />;
}
