import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldOff, Loader2 } from 'lucide-react';
import { AppProvider, useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { ModuleKey } from './types/domain';
import { Card } from './components/ui';

const DashboardPage = lazy(() =>
  import('./modules/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AssetsPage = lazy(() =>
  import('./modules/assets/AssetsPage').then((m) => ({ default: m.AssetsPage }))
);
const ProjectsPage = lazy(() =>
  import('./modules/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const AmcPage = lazy(() =>
  import('./modules/amc/AmcPage').then((m) => ({ default: m.AmcPage }))
);
const VisitsPage = lazy(() =>
  import('./modules/visits/VisitsPage').then((m) => ({ default: m.VisitsPage }))
);
const TicketsPage = lazy(() =>
  import('./modules/tickets/TicketsPage').then((m) => ({ default: m.TicketsPage }))
);
const BillingPage = lazy(() =>
  import('./modules/billing/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const CommunicationsPage = lazy(() =>
  import('./modules/communications/CommunicationsPage').then((m) => ({
    default: m.CommunicationsPage,
  }))
);
const ReportsPage = lazy(() =>
  import('./modules/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const AssistantPage = lazy(() =>
  import('./modules/assistant/AssistantPage').then((m) => ({ default: m.AssistantPage }))
);
const SettingsPage = lazy(() =>
  import('./modules/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center py-24 text-slate-500 dark:text-slate-400">
    <Loader2 className="w-5 h-5 animate-spin mr-2 text-amber-500" />
    <span className="text-sm font-medium">Loading workspace...</span>
  </div>
);

const RouteGuard: React.FC<{ module: ModuleKey; children: React.ReactNode }> = ({
  module,
  children,
}) => {
  const { can, role } = useAppStore();
  if (!can(module, 'view')) {
    return (
      <Card className="p-10 text-center max-w-lg mx-auto mt-10 space-y-2">
        <ShieldOff className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Module Restricted in Current Demo Role
        </h2>
        <p className="text-xs text-slate-500">
          Your active demo role (<strong>{role.replace(/_/g, ' ')}</strong>) does not have view access
          to <strong>{module}</strong>. Switch roles from the top bar or Settings → Demo Roles Matrix.
        </p>
      </Card>
    );
  }
  return <>{children}</>;
};

const AppRoutes: React.FC = () => (
  <AppShell>
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<RouteGuard module="dashboard"><DashboardPage /></RouteGuard>} />
        <Route path="/assets" element={<RouteGuard module="assets"><AssetsPage /></RouteGuard>} />
        <Route path="/projects" element={<RouteGuard module="projects"><ProjectsPage /></RouteGuard>} />
        <Route path="/amc" element={<RouteGuard module="amc"><AmcPage /></RouteGuard>} />
        <Route path="/visits" element={<RouteGuard module="visits"><VisitsPage /></RouteGuard>} />
        <Route path="/tickets" element={<RouteGuard module="tickets"><TicketsPage /></RouteGuard>} />
        <Route path="/billing" element={<RouteGuard module="billing"><BillingPage /></RouteGuard>} />
        <Route path="/communications" element={<RouteGuard module="communications"><CommunicationsPage /></RouteGuard>} />
        <Route path="/reports" element={<RouteGuard module="reports"><ReportsPage /></RouteGuard>} />
        <Route path="/assistant" element={<RouteGuard module="assistant"><AssistantPage /></RouteGuard>} />
        <Route path="/settings" element={<RouteGuard module="settings"><SettingsPage /></RouteGuard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  </AppShell>
);

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
