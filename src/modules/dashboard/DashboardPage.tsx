import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  HardHat,
  ShieldCheck,
  AlertOctagon,
  CalendarClock,
  IndianRupee,
  ArrowRight,
  Plus,
  Bot,
  Clock,
  Package,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import { computeDashboardMetrics, deriveAmcStatus } from '../../utils/calculations';
import { formatCurrency, formatDate, formatDateTime, todayIso } from '../../utils/format';
import { Button, Card, PageHeader, StatusBadge } from '../../components/ui';

const PIE_COLORS = ['#0B1628', '#D97706', '#0284C7', '#10B981', '#E11D48', '#64748B'];

export const DashboardPage: React.FC = () => {
  const { db, branchId, inBranch, getAsset, getCustomer } = useAppStore();
  const navigate = useNavigate();

  const metrics = useMemo(() => computeDashboardMetrics(db, branchId), [db, branchId]);

  const assetStatusData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of db.assets) {
      if (a.archived || !inBranch(a.branchId)) continue;
      counts[a.status] = (counts[a.status] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [db.assets, inBranch]);

  const ticketStageData = useMemo(() => {
    const stages = ['Open', 'Assigned', 'In Progress', 'Awaiting Review', 'Reopened', 'Closed'];
    return stages.map((name) => ({
      name: name === 'Awaiting Review' ? 'Review' : name,
      count: db.tickets.filter((t) => !t.archived && inBranch(t.branchId) && t.status === name).length,
    }));
  }, [db.tickets, inBranch]);

  const amcAttention = useMemo(
    () =>
      db.amcs
        .filter((c) => !c.archived && inBranch(c.branchId))
        .map((c) => ({ ...c, computed: deriveAmcStatus(c, db.settings.amcExpiryWarningDays) }))
        .filter((c) => c.computed === 'Expiring Soon' || c.computed === 'Expired')
        .slice(0, 5),
    [db.amcs, db.settings.amcExpiryWarningDays, inBranch]
  );

  const overdueList = useMemo(() => {
    const today = todayIso();
    return db.visits
      .filter(
        (v) =>
          !v.archived &&
          inBranch(v.branchId) &&
          (v.status === 'Overdue' || (v.status === 'Scheduled' && v.scheduledDate < today))
      )
      .slice(0, 5);
  }, [db.visits, inBranch]);

  const kpis = [
    {
      label: 'Active Lifts',
      value: metrics.activeLifts,
      sub: 'Registered & active',
      icon: Building2,
      to: '/assets',
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30',
    },
    {
      label: 'Installations Due',
      value: metrics.installationsDue,
      sub: 'Approved / In Progress / Handover',
      icon: HardHat,
      to: '/projects',
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-900/30',
    },
    {
      label: 'AMC Renewals',
      value: metrics.amcRenewalsDue,
      sub: `Pipeline ${formatCurrency(metrics.amcPipelineValue, db.settings.currencySymbol)}`,
      icon: ShieldCheck,
      to: '/amc',
      accent: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30',
    },
    {
      label: 'Open Tickets',
      value: metrics.openBreakdownTickets,
      sub: metrics.avgTicketResponseMinutes ? `Avg response ${metrics.avgTicketResponseMinutes} min` : 'No responses yet',
      icon: AlertOctagon,
      to: '/tickets',
      accent: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/30',
    },
    {
      label: 'Overdue Visits',
      value: metrics.overdueVisits,
      sub: `${metrics.pendingReviews} awaiting review`,
      icon: CalendarClock,
      to: '/visits',
      accent: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/30',
    },
    {
      label: 'Collections',
      value: formatCurrency(metrics.collectionsTotal, db.settings.currencySymbol),
      sub: `Due: ${formatCurrency(metrics.outstandingReceivables, db.settings.currencySymbol)}`,
      icon: IndianRupee,
      to: '/billing',
      accent: 'text-[#0B1628] dark:text-amber-400 bg-slate-100 dark:bg-slate-800',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Command Dashboard"
        subtitle={`Live metrics from local records • Scope: ${
          branchId === 'ALL' ? 'All Branches' : db.branches.find((b) => b.id === branchId)?.name
        }`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('/assistant')}>
              <Bot className="w-3.5 h-3.5 text-amber-600" /> Local Assistant
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/tickets')}>
              <Plus className="w-3.5 h-3.5" /> Log Ticket
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/assets')}>
              <Plus className="w-3.5 h-3.5" /> Register Lift
            </Button>
          </>
        }
      />

      {/* 6 Product-Specific KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              onClick={() => navigate(k.to)}
              className="text-left p-4 rounded-xl bg-white dark:bg-[#0F1C30] border border-slate-200/90 dark:border-slate-800 hover:border-amber-500/70 transition-all shadow-xs group cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`p-2 rounded-lg ${k.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-amber-500 transition-colors" />
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {k.label}
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums truncate">
                {k.value}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">{k.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Breakdown Tickets by Stage
              </h2>
              <p className="text-xs text-slate-500">Derived from current local ticket register</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tickets')}>
              Open Board
            </Button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ticketStageData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#D97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Lift Asset Status</h2>
            <p className="text-xs text-slate-500">Distribution of registered units</p>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={assetStatusData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={2}
                >
                  {assetStatusData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {assetStatusData.map((d, i) => (
              <span key={d.name} className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                {d.name}: <strong className="tabular-nums">{d.value}</strong>
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Action Queues Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-500" /> AMC Renewal Queue
            </h2>
            <button onClick={() => navigate('/amc')} className="text-xs text-amber-600 hover:underline cursor-pointer">
              View all
            </button>
          </div>
          {amcAttention.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No AMCs expiring soon.</p>
          ) : (
            <div className="space-y-2">
              {amcAttention.map((c) => (
                <div
                  key={c.id}
                  onClick={() => navigate('/amc')}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 hover:bg-amber-50 dark:hover:bg-amber-900/20 flex items-center justify-between cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {c.refCode} • {getAsset(c.assetId)?.assetId}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {getCustomer(c.customerId)?.name} • Ends {formatDate(c.endDate)}
                    </div>
                  </div>
                  <StatusBadge status={c.computed} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-rose-500" /> Overdue Visits
            </h2>
            <button onClick={() => navigate('/visits')} className="text-xs text-amber-600 hover:underline cursor-pointer">
              Planner
            </button>
          </div>
          {overdueList.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No overdue visits.</p>
          ) : (
            <div className="space-y-2">
              {overdueList.map((v) => (
                <div
                  key={v.id}
                  onClick={() => navigate('/visits')}
                  className="p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-900/20 flex items-center justify-between cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {v.refCode} • {getAsset(v.assetId)?.assetId}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Due {formatDate(v.scheduledDate)} • {v.scheduledSlot}
                    </div>
                  </div>
                  <StatusBadge status="Overdue" />
                </div>
              ))}
            </div>
          )}
          {metrics.lowStockParts > 0 && (
            <div
              onClick={() => navigate('/billing')}
              className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 cursor-pointer"
            >
              <Package className="w-4 h-4 shrink-0" />
              <span><strong>{metrics.lowStockParts}</strong> spare part SKU(s) at or below reorder level.</span>
            </div>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-400" /> Recent Activity
            </h2>
            <button onClick={() => navigate('/settings')} className="text-xs text-amber-600 hover:underline cursor-pointer">
              Audit log
            </button>
          </div>
          <div className="space-y-2.5">
            {db.auditLog.slice(0, 6).map((a) => (
              <div key={a.id} className="text-xs border-b border-slate-100 dark:border-slate-800 last:border-0 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{a.action}</span>
                  <span className="text-[10px] text-slate-400 tabular-nums">{a.entityRef}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{a.summary}</p>
                <div className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(a.timestamp)}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
