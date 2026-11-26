/**
 * modules/fase2/Fase2Pages.tsx — Páginas placeholder de los módulos de Fase 2 (sin datos, sin Supabase).
 * REGLA DE NEGOCIO: no construir Fase 2 todavía (CLAUDE.md #7): acá solo hay estructura visible para el cliente.
 */

import { History, LayoutDashboard, MessageSquare, ScanEye, Wrench } from 'lucide-react';
import { PhasePlaceholder } from '../../components/ui/PhasePlaceholder';

export function DashboardPage() {
  return <PhasePlaceholder title="Dashboard" icon={LayoutDashboard} description="Indicadores de cumplimiento de un vistazo." />;
}
export function EquiposPage() {
  return <PhasePlaceholder title="Equipos" icon={Wrench} description="Inspecciones de equipos con código QR." />;
}
export function OpsPage() {
  return <PhasePlaceholder title="OPS" icon={ScanEye} description="Observaciones preventivas de seguridad." />;
}
export function ConsultasPage() {
  return <PhasePlaceholder title="Consultas" icon={MessageSquare} description="Canal de consultas del personal." />;
}
export function HistorialPage() {
  return <PhasePlaceholder title="Historial" icon={History} description="Historial de inspecciones y actividad." />;
}
