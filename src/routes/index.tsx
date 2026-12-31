/**
 * routes/index.tsx — Definición central de rutas y guards por rol.
 * Módulo: Setup / M1 (guards) — cada ruta apunta a la página de su módulo.
 *
 * Guards revisados con la autenticación real (M1): /trainers solo gerente.
 * /trainings/new y /trainings/:id/edit: gerente y capacitador (M6: el Gerente puede cargar las propias).
 * PERMISOS: el guard solo mejora la UX; la seguridad real está en RLS / Edge Functions.
 */

import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireRole } from '../auth/RequireRole';
import { useAuth } from '../auth/useAuth';
import { ROLES_AUDITORIAS, ROLES_FRENTES, ROLES_CARGA_AUDITORIAS, ROLES_CARGA_FRENTES, ROLES_A_CARGO, TODOS_LOS_ROLES } from '../lib/constants';
import { AppShell } from '../components/layout/AppShell';
import { EmptyState } from '../components/ui/EmptyState';
import { PageSkeleton } from '../components/ui/Skeleton';

// Cada página se carga bajo demanda (code splitting por ruta) para que el bundle inicial no pese casi 1 MB.
const LoginPage = lazy(() => import('../modules/login').then((m) => ({ default: m.LoginPage })));
const TrainerUsersPage = lazy(() => import('../modules/login').then((m) => ({ default: m.TrainerUsersPage })));
const ChangePasswordPage = lazy(() => import('../modules/login').then((m) => ({ default: m.ChangePasswordPage })));
const ForgotPasswordPage = lazy(() => import('../modules/login').then((m) => ({ default: m.ForgotPasswordPage })));
const AccessPage = lazy(() => import('../modules/personnel').then((m) => ({ default: m.AccessPage })));
const PersonnelListPage = lazy(() => import('../modules/personnel').then((m) => ({ default: m.PersonnelListPage })));
const PersonnelDetailPage = lazy(() => import('../modules/personnel').then((m) => ({ default: m.PersonnelDetailPage })));
const PositionsPage = lazy(() => import('../modules/positions').then((m) => ({ default: m.PositionsPage })));
const PlanPage = lazy(() => import('../modules/plan').then((m) => ({ default: m.PlanPage })));
const TrainingsListPage = lazy(() => import('../modules/trainings').then((m) => ({ default: m.TrainingsListPage })));
const TrainingFormPage = lazy(() => import('../modules/trainings').then((m) => ({ default: m.TrainingFormPage })));
const TrainingDetailPage = lazy(() => import('../modules/trainings').then((m) => ({ default: m.TrainingDetailPage })));
const CertificateVerifyPage = lazy(() => import('../modules/certificates').then((m) => ({ default: m.CertificateVerifyPage })));
const PublicLookupPage = lazy(() => import('../modules/certificates').then((m) => ({ default: m.PublicLookupPage })));
const SignatureSettingsPage = lazy(() => import('../modules/certificates').then((m) => ({ default: m.SignatureSettingsPage })));
const CompliancePage = lazy(() => import('../modules/compliance').then((m) => ({ default: m.CompliancePage })));
const ProceduresPage = lazy(() => import('../modules/procedures/ProceduresPage').then((m) => ({ default: m.ProceduresPage })));
const MyCoursesPage = lazy(() => import('../modules/courses').then((m) => ({ default: m.MyCoursesPage })));
const TakeCoursePage = lazy(() => import('../modules/courses').then((m) => ({ default: m.TakeCoursePage })));
const CoursesPage = lazy(() => import('../modules/courses').then((m) => ({ default: m.CoursesPage })));
const CourseEditPage = lazy(() => import('../modules/courses').then((m) => ({ default: m.CourseEditPage })));
const ReportsPage = lazy(() => import('../modules/reports').then((m) => ({ default: m.ReportsPage })));
const DashboardPage = lazy(() => import('../modules/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MyProfilePage = lazy(() => import('../modules/profile').then((m) => ({ default: m.MyProfilePage })));
const EquiposPage = lazy(() => import('../modules/fase2/Fase2Pages').then((m) => ({ default: m.EquiposPage })));
const OpsListPage = lazy(() => import('../modules/ops').then((m) => ({ default: m.OpsListPage })));
const OpsNewPage = lazy(() => import('../modules/ops').then((m) => ({ default: m.OpsNewPage })));
const OpsDetailPage = lazy(() => import('../modules/ops').then((m) => ({ default: m.OpsDetailPage })));
const ConsultasPage = lazy(() => import('../modules/consultas/ConsultasPage').then((m) => ({ default: m.ConsultasPage })));
const AuditsListPage = lazy(() => import('../modules/audits').then((m) => ({ default: m.AuditsListPage })));
const AuditNewPage = lazy(() => import('../modules/audits').then((m) => ({ default: m.AuditNewPage })));
const AuditDetailPage = lazy(() => import('../modules/audits').then((m) => ({ default: m.AuditDetailPage })));
const InspeccionesPage = lazy(() => import('../modules/fase2/Fase2Pages').then((m) => ({ default: m.InspeccionesPage })));
const HistorialPage = lazy(() => import('../modules/fase2/Fase2Pages').then((m) => ({ default: m.HistorialPage })));

/** Pantalla de inicio según el rol. */
function Home() {
  const { user } = useAuth();
  const INICIO: Record<string, string> = {
    gerente: '/dashboard',
    capacitador: '/trainings',
    responsable_sht: '/dashboard',
    supervisor: '/ops',
    operario: '/mis-cursos',
  };
  const inicio = INICIO[user?.rol ?? ''] ?? '/ops';
  return <Navigate to={inicio} replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="p-4 lg:p-6"><PageSkeleton /></div>}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/consulta" element={<PublicLookupPage />} />
      <Route path="/olvide-contrasena" element={<ForgotPasswordPage />} />
      <Route path="/restablecer" element={<ChangePasswordPage recovery />} />
      <Route path="/cambiar-password" element={<ChangePasswordPage />} />
      <Route path="/certificado/:id" element={<CertificateVerifyPage />} />
      <Route
        element={
          <RequireRole roles={TODOS_LOS_ROLES}>
            <AppShell />
          </RequireRole>
        }
      >
        <Route path="/" element={<Home />} />
        <Route path="/perfil" element={<MyProfilePage />} />
        <Route
          path="/personnel/accesos"
          element={
            <RequireRole roles={['gerente']}>
              <AccessPage />
            </RequireRole>
          }
        />
        <Route
          path="/trainers"
          element={
            <RequireRole roles={['gerente']}>
              <TrainerUsersPage />
            </RequireRole>
          }
        />
        <Route
          path="/personnel"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <PersonnelListPage />
            </RequireRole>
          }
        />
        <Route
          path="/personnel/:id"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <PersonnelDetailPage />
            </RequireRole>
          }
        />
        <Route
          path="/positions"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <PositionsPage />
            </RequireRole>
          }
        />
        {/* El Catálogo de temas se fusionó con los cursos (reunión 29/12). */}
        <Route path="/topics" element={<Navigate to="/cursos?vista=historial" replace />} />
        <Route
          path="/plan"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <PlanPage />
            </RequireRole>
          }
        />
        <Route
          path="/trainings"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <TrainingsListPage />
            </RequireRole>
          }
        />
        <Route
          path="/trainings/new"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <TrainingFormPage />
            </RequireRole>
          }
        />
        <Route
          path="/trainings/:id/edit"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <TrainingFormPage />
            </RequireRole>
          }
        />
        <Route
          path="/trainings/:id"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <TrainingDetailPage />
            </RequireRole>
          }
        />
        <Route
          path="/compliance"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <CompliancePage />
            </RequireRole>
          }
        />
        <Route
          path="/certificate-signature"
          element={
            <RequireRole roles={['gerente']}>
              <SignatureSettingsPage />
            </RequireRole>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <ReportsPage />
            </RequireRole>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireRole roles={['gerente', 'responsable_sht']}>
              <DashboardPage />
            </RequireRole>
          }
        />
        <Route
          path="/equipos"
          element={
            <RequireRole roles={['gerente']}>
              <EquiposPage />
            </RequireRole>
          }
        />
        {/* PERMISOS: cada persona ve solo sus cursos (my_courses, 0037). */}
        <Route path="/mis-cursos" element={<MyCoursesPage />} />
        <Route path="/mis-cursos/curso/:courseId" element={<TakeCoursePage />} />
        <Route
          path="/cursos"
          element={
            <RequireRole roles={['gerente', 'capacitador', 'responsable_sht']}>
              <CoursesPage />
            </RequireRole>
          }
        />
        <Route
          path="/cursos/:id"
          element={
            <RequireRole roles={['gerente', 'capacitador']}>
              <CourseEditPage />
            </RequireRole>
          }
        />
        {/* Todos menos el Operario (ROLES_A_CARGO). RLS decide qué OPS ve cada uno. */}
        <Route
          path="/ops"
          element={
            <RequireRole roles={ROLES_A_CARGO}>
              <OpsListPage />
            </RequireRole>
          }
        />
        <Route path="/procedimientos" element={<ProceduresPage />} />
        <Route
          path="/auditorias/frentes"
          element={
            <RequireRole roles={ROLES_FRENTES}>
              <AuditsListPage formulario="frente" />
            </RequireRole>
          }
        />
        <Route
          path="/auditorias/frentes/nueva"
          element={
            <RequireRole roles={ROLES_CARGA_FRENTES}>
              <AuditNewPage formulario="frente" />
            </RequireRole>
          }
        />
        <Route
          path="/auditorias/frentes/:id"
          element={
            <RequireRole roles={ROLES_FRENTES}>
              <AuditDetailPage formulario="frente" />
            </RequireRole>
          }
        />
        <Route
          path="/auditorias/visitas"
          element={
            <RequireRole roles={ROLES_AUDITORIAS}>
              <AuditsListPage formulario="visita" />
            </RequireRole>
          }
        />
        <Route
          path="/auditorias/visitas/nueva"
          element={
            <RequireRole roles={ROLES_CARGA_AUDITORIAS}>
              <AuditNewPage formulario="visita" />
            </RequireRole>
          }
        />
        <Route
          path="/auditorias/visitas/:id"
          element={
            <RequireRole roles={ROLES_AUDITORIAS}>
              <AuditDetailPage formulario="visita" />
            </RequireRole>
          }
        />
        <Route path="/auditorias/inspecciones" element={<Navigate to="/inspecciones" replace />} />
        <Route
          path="/inspecciones"
          element={
            <RequireRole roles={ROLES_AUDITORIAS}>
              <InspeccionesPage />
            </RequireRole>
          }
        />
        <Route
          path="/ops/new"
          element={
            <RequireRole roles={ROLES_A_CARGO}>
              <OpsNewPage />
            </RequireRole>
          }
        />
        <Route
          path="/ops/:id"
          element={
            <RequireRole roles={ROLES_A_CARGO}>
              <OpsDetailPage />
            </RequireRole>
          }
        />
        {/* PERMISOS: los ingresos y su autor solo los entrega la base a Gerente y Resp. de SyH (0039). */}
        <Route path="/comunicaciones" element={<ConsultasPage />} />
        <Route
          path="/historial"
          element={
            <RequireRole roles={['gerente']}>
              <HistorialPage />
            </RequireRole>
          }
        />
      </Route>
      <Route path="*" element={<EmptyState title="Página no encontrada" />} />
    </Routes>
    </Suspense>
  );
}
