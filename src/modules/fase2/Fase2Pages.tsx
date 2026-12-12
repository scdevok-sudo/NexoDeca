/**
 * modules/fase2/Fase2Pages.tsx — Páginas placeholder de los módulos de Fase 2 (sin datos, sin Supabase).
 * REGLA DE NEGOCIO: acá queda solo lo que todavía no se construyó (estructura visible para el cliente).
 */

import { History, ShieldCheck, Wrench } from 'lucide-react';
import { PhasePlaceholder } from '../../components/ui/PhasePlaceholder';

export function EquiposPage() {
  return <PhasePlaceholder title="Equipos" icon={Wrench} description="Inspecciones de equipos con código QR." />;
}
export function HistorialPage() {
  return <PhasePlaceholder title="Historial" icon={History} description="Historial de inspecciones y actividad." />;
}

// REGLA DE NEGOCIO: sin campos ni checklist hasta que Deca mande los formularios reales (no inventar).
// TODO(consultar a Santi): Inspecciones de seguridad espera los checklists reales (Frentes y Visitas ya están en modules/audits).
function EnConstruccion({ title, icon }: { title: string; icon: typeof ShieldCheck }) {
  return (
    <PhasePlaceholder
      title={title}
      icon={icon}
      heading="En construcción"
      description="A la espera de la plantilla de Deca."
    />
  );
}
export function InspeccionesPage() {
  return <EnConstruccion title="Inspecciones de seguridad" icon={ShieldCheck} />;
}
