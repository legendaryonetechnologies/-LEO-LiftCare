import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { AppProvider, useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { AssetsPage } from './modules/assets/AssetsPage';
import { ProjectsPage } from './modules/projects/ProjectsPage';
import { AmcPage } from './modules/amc/AmcPage';
import { VisitsPage } from './modules/visits/VisitsPage';
import { TicketsPage } from './modules/tickets/TicketsPage';
import { BillingPage } from './modules/billing/BillingPage';
import { CommunicationsPage } from './modules/communications/CommunicationsPage';
import { ReportsPage } from './modules/reports/ReportsPage';
import { AssistantPage } from './modules/assistant/AssistantPage';
import { SettingsPage } from './modules/settings/SettingsPage';
import { ModuleKey } from './types/domain';
import { Card } from './components/ui';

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
