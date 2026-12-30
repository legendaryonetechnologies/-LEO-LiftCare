import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  HardHat,
  ShieldCheck,
  CalendarClock,
  AlertOctagon,
  ReceiptIndianRupee,
  MessageSquareText,
  BarChart3,
  Bot,
  Settings,
  Search,
  Bell,
  Moon,
  Sun,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
  UserCheck,
  ExternalLink,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { MODULE_LABELS, ROLE_DEFINITIONS, ROLE_ORDER } from '../../config/constants';
import { ModuleKey } from '../../types/domain';
import { cn, Modal, ToastContainer } from '../ui';
import { computeDashboardMetrics } from '../../utils/calculations';

interface NavGroup {
  label: string;
  items: { key: ModuleKey; to: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { key: 'dashboard', to: '/', icon: LayoutDashboard },
      { key: 'assets', to: '/assets', icon: Building2 },
      { key: 'projects', to: '/projects', icon: HardHat },
    ],
  },
  {
    label: 'Service & AMC',
    items: [
      { key: 'amc', to: '/amc', icon: ShieldCheck },
      { key: 'visits', to: '/visits', icon: CalendarClock },
      { key: 'tickets', to: '/tickets', icon: AlertOctagon },
    ],
  },
  {
    label: 'Finance & Tools',
    items: [
      { key: 'billing', to: '/billing', icon: ReceiptIndianRupee },
      { key: 'reports', to: '/reports', icon: BarChart3 },
      { key: 'communications', to: '/communications', icon: MessageSquareText },
      { key: 'assistant', to: '/assistant', icon: Bot },
      { key: 'settings', to: '/settings', icon: Settings },
    ],
  },
];

export const BrandLogo: React.FC<{ collapsed?: boolean }> = ({ collapsed }) => {
  const { db } = useAppStore();
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div className="w-9 h-9 rounded-lg bg-white/95 border border-slate-200/60 flex items-center justify-center shrink-0 overflow-hidden p-1">
        {!imgError ? (
          <img
            src={db.settings.logoUrl}
            alt="Legendary One logo"
            className="w-full h-full object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="text-xs font-black text-[#0B1628] tracking-tighter">LO</span>
        )}
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="text-sm font-bold text-white tracking-tight truncate">
            {db.settings.productName}
          </div>
          <div className="text-[10px] text-amber-400 font-medium truncate">
            Powered by {db.settings.companyName}
          </div>
        </div>
      )}
    </div>
  );
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    role,
    setRole,
    can,
    branchId,
    setBranchId,
    updateSettings,
    toasts,
    dismissToast,
  } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');

  const metrics = useMemo(() => computeDashboardMetrics(db, branchId), [db, branchId]);
  const alertCount = metrics.amcRenewalsDue + metrics.overdueVisits + metrics.openBreakdownTickets;

  const currentNavLabel = useMemo(() => {
    const path = location.pathname;
    if (path === '/') return 'Dashboard';
    const match = NAV_GROUPS.flatMap((g) => g.items).find((i) =>
      i.to !== '/' ? path.startsWith(i.to) : false
    );
    return match ? MODULE_LABELS[match.key] : 'Workspace';
  }, [location.pathname]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: { type: string; title: string; subtitle: string; to: string }[] = [];
    for (const c of db.customers) {
      if (c.name.toLowerCase().includes(q) || c.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'Customer', title: c.name, subtitle: c.refCode, to: '/assets' });
      }
    }
    for (const a of db.assets) {
      if (
        a.assetId.toLowerCase().includes(q) ||
        a.model.toLowerCase().includes(q) ||
        a.serialPlaceholder.toLowerCase().includes(q)
      ) {
        results.push({ type: 'Lift Asset', title: a.assetId, subtitle: `${a.liftTypeLabel} • ${a.model}`, to: `/assets?asset=${a.id}` });
      }
    }
    for (const p of db.projects) {
      if (p.refCode.toLowerCase().includes(q) || p.approvedQuoteRef.toLowerCase().includes(q)) {
        results.push({ type: 'Project', title: p.refCode, subtitle: `${p.stage} • Quote ${p.approvedQuoteRef}`, to: '/projects' });
      }
    }
    for (const amc of db.amcs) {
      if (amc.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'AMC', title: amc.refCode, subtitle: `${amc.contractType} • ${amc.status}`, to: '/amc' });
      }
    }
    for (const t of db.tickets) {
      if (t.refCode.toLowerCase().includes(q) || t.reportedIssue.toLowerCase().includes(q)) {
        results.push({ type: 'Ticket', title: t.refCode, subtitle: t.reportedIssue, to: '/tickets' });
      }
    }
    for (const inv of db.invoices) {
      if (inv.refCode.toLowerCase().includes(q)) {
        results.push({ type: 'Invoice', title: inv.refCode, subtitle: `₹${inv.grandTotal.toLocaleString('en-IN')} • ${inv.status}`, to: '/billing' });
      }
    }
    return results.slice(0, 14);
  }, [query, db]);

  const roleDef = ROLE_DEFINITIONS[role];

  const renderNavContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#0B1628] text-slate-300">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/10 shrink-0">
        <BrandLogo collapsed={!isMobile && collapsed} />
        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => can(item.key, 'view'));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.key}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={!isMobile && collapsed ? MODULE_LABELS[item.key] : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                            : 'text-slate-300 hover:bg-white/7 hover:text-white border border-transparent'
                        )
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!collapsed || isMobile) && (
                        <span className="truncate">{MODULE_LABELS[item.key]}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer disclaimer & collapse */}
      <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="px-2 py-2 rounded-lg bg-white/5 border border-white/10 text-[10px] leading-relaxed text-slate-400">
            <div className="text-amber-400 font-semibold mb-0.5">Frontend Demo Only</div>
            Administrative records stored locally. No live equipment control or external auth.
            <a
              href={db.settings.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 flex items-center gap-1 text-slate-300 hover:text-amber-400"
            >
              legendaryone.in <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        )}
        {!isMobile && (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span>Collapse</span></>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-[#08101E] text-slate-900 dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-screen transition-all duration-200 border-r border-slate-800 no-print',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{renderNavContent(true)}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0B1628]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">LEO LiftCare</span>
                <span>/</span>
                <span className="truncate font-semibold text-[#0B1628] dark:text-amber-400">
                  {currentNavLabel}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 hidden sm:block truncate">
                {db.settings.tagline} • Demo roles — not secure authentication
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Search trigger */}
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 hover:border-amber-500/60 cursor-pointer"
              aria-label="Global record search"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search records...</span>
            </button>

            {/* Branch selector */}
            <div className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1">
              <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                aria-label="Select branch scope"
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Branches</option>
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.city}
                  </option>
                ))}
              </select>
            </div>

            {/* Role switcher */}
            <div className="hidden xl:flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1">
              <UserCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                aria-label="Switch demo role"
                className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {ROLE_ORDER.map((rk) => (
                  <option key={rk} value={rk}>
                    {ROLE_DEFINITIONS[rk].label}
                  </option>
                ))}
              </select>
            </div>

            {/* Alerts popover */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Local reminders and alerts"
              >
                <Bell className="w-4 h-4" />
                {alertCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {alertCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#0F1C30] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Local Event Alerts
                    </span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-700"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2 text-xs">
                    <button
                      onClick={() => { setNotifOpen(false); navigate('/amc'); }}
                      className="w-full text-left p-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 cursor-pointer"
                    >
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        {metrics.amcRenewalsDue} AMC Renewal(s) Due / Expired
                      </div>
                      <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                        Open AMC & Warranty pipeline
                      </div>
                    </button>
                    <button
                      onClick={() => { setNotifOpen(false); navigate('/visits'); }}
                      className="w-full text-left p-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/30 cursor-pointer"
                    >
                      <div className="font-semibold text-rose-800 dark:text-rose-300">
                        {metrics.overdueVisits} Overdue Service Visit(s)
                      </div>
                      <div className="text-[11px] text-rose-700/80 dark:text-rose-400/80">
                        Review Service Visit Planner
                      </div>
                    </button>
                    <button
                      onClick={() => { setNotifOpen(false); navigate('/tickets'); }}
                      className="w-full text-left p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {metrics.openBreakdownTickets} Open Breakdown Ticket(s)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Open ticket queue
                      </div>
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    Local reminders only. No external push or WhatsApp delivery.
                  </p>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={() =>
                updateSettings({ theme: db.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle light/dark theme"
            >
              {db.settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <span
              className={cn(
                'hidden sm:inline-flex text-[10px] font-semibold px-2 py-1 rounded-full',
                roleDef.badgeColor
              )}
              title="Demo role switcher available in top bar and Settings"
            >
              {roleDef.label}
            </span>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">{children}</main>

        {/* Subtle footer */}
        <footer className="px-6 py-3 border-t border-slate-200/80 dark:border-slate-800/80 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            {db.settings.productName} • Administrative service-management demo only (not real equipment control or safety certification)
          </span>
          <span>Powered by {db.settings.companyName} — {db.settings.tagline}</span>
        </footer>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Record Search"
        subtitle="Search across customers, lift assets, projects, AMC contracts, tickets, and invoices."
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type asset ID (LIFT-CHN-001), customer, ticket, AMC..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {query.trim() === '' ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Start typing a reference code, customer name, or lift asset ID.
              </p>
            ) : searchResults.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No matching records found for “{query}”.
              </p>
            ) : (
              searchResults.map((r, idx) => (
                <button
                  key={`${r.type}-${r.title}-${idx}`}
                  onClick={() => {
                    setSearchOpen(false);
                    setQuery('');
                    navigate(r.to);
                  }}
                  className="w-full flex items-center justify-between px-2 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left rounded-lg cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {r.subtitle}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {r.type}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
