import React, { useMemo, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  List,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Search,
  Download,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { InstallationProject, ProjectStage } from '../../types/domain';
import {
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  SlideOver,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { formatCurrency, formatDate, todayIso } from '../../utils/format';
import { exportToCsv } from '../../utils/exporters';
import { uid } from '../../utils/id';

const BOARD_STAGES: ProjectStage[] = [
  'Quoted',
  'Approved',
  'In Progress',
  'Handover Pending',
  'Handed Over',
];

export const ProjectsPage: React.FC = () => {
  const {
    db,
    can,
    branchId,
    inBranch,
    getCustomer,
    getSite,
    getAsset,
    addProject,
    updateProject,
    completeProjectHandover,
    notify,
  } = useAppStore();

  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<InstallationProject | null>(null);
  const [newMilestone, setNewMilestone] = useState('');

  const [form, setForm] = useState({
    assetId: db.assets[0]?.id ?? '',
    approvedQuoteRef: `QT-26-${Math.floor(300 + Math.random() * 600)}`,
    quoteAmount: 950000,
    coordinator: db.branches[0]?.managerName ?? 'Aravindhan Sundaram',
    plannedStartDate: todayIso(),
    plannedEndDate: todayIso(),
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.projects.filter((p) => {
      if (p.archived || !inBranch(p.branchId)) return false;
      if (q) {
        const cust = getCustomer(p.customerId)?.name.toLowerCase() ?? '';
        const asset = getAsset(p.assetId)?.assetId.toLowerCase() ?? '';
        return (
          p.refCode.toLowerCase().includes(q) ||
          p.approvedQuoteRef.toLowerCase().includes(q) ||
          cust.includes(q) ||
          asset.includes(q)
        );
      }
      return true;
    });
  }, [db.projects, inBranch, search, getCustomer, getAsset]);

  const liveDetail = detail ? db.projects.find((p) => p.id === detail.id) ?? detail : null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = getAsset(form.assetId);
    if (!asset) return notify('error', 'Select a valid lift asset');
    if (form.plannedEndDate < form.plannedStartDate) {
      return notify('error', 'Invalid date order', 'Planned end date cannot be before start date.');
    }
    addProject({
      branchId: branchId === 'ALL' ? asset.branchId : branchId,
      customerId: asset.customerId,
      siteId: asset.siteId,
      assetId: asset.id,
      approvedQuoteRef: form.approvedQuoteRef.trim(),
      quoteAmount: Math.max(0, Number(form.quoteAmount) || 0),
      coordinator: form.coordinator.trim(),
      plannedStartDate: form.plannedStartDate,
      plannedEndDate: form.plannedEndDate,
      stage: 'Quoted',
      reviewStatus: 'Pending Review',
      documentedCompletionPct: 0,
      milestones: [
        { id: uid('ms'), title: 'Site Readiness & Documentation', plannedDate: form.plannedStartDate, done: false },
        { id: uid('ms'), title: 'Material Dispatch Logged', plannedDate: form.plannedStartDate, done: false },
        { id: uid('ms'), title: 'Final Handover Documentation', plannedDate: form.plannedEndDate, done: false },
      ],
      handoverChecklist: [
        { id: uid('hc'), label: 'Customer site contact confirmed', checked: false },
        { id: uid('hc'), label: 'Asset ID label recorded in register', checked: false },
        { id: uid('hc'), label: 'Warranty period dates agreed', checked: false },
        { id: uid('hc'), label: 'AMC proposal shared', checked: false },
      ],
      notes: form.notes,
    });
    setCreateOpen(false);
  };

  const toggleMilestone = (proj: InstallationProject, msId: string) => {
    const nextMilestones = proj.milestones.map((m) =>
      m.id === msId
        ? { ...m, done: !m.done, completedDate: !m.done ? todayIso() : undefined }
        : m
    );
    const doneCount = nextMilestones.filter((m) => m.done).length;
    const pct = nextMilestones.length > 0 ? Math.round((doneCount / nextMilestones.length) * 100) : 0;
    updateProject(proj.id, { milestones: nextMilestones, documentedCompletionPct: pct });
  };

  const toggleChecklist = (proj: InstallationProject, hcId: string) => {
    const nextList = proj.handoverChecklist.map((h) =>
      h.id === hcId ? { ...h, checked: !h.checked } : h
    );
    updateProject(proj.id, { handoverChecklist: nextList });
  };

  const handleExport = () => {
    const rows = filtered.map((p) => ({
      RefCode: p.refCode,
      Asset: getAsset(p.assetId)?.assetId ?? '',
      Customer: getCustomer(p.customerId)?.name ?? '',
      QuoteRef: p.approvedQuoteRef,
      QuoteAmount: p.quoteAmount,
      Coordinator: p.coordinator,
      Stage: p.stage,
      ReviewStatus: p.reviewStatus,
      CompletionPct: p.documentedCompletionPct,
      PlannedEnd: p.plannedEndDate,
    }));
    exportToCsv('leo-liftcare-projects.csv', rows);
    notify('success', `Exported ${rows.length} project rows`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Installation Projects"
        subtitle="Project board, milestone progress, and administrative handover records (no engineering instructions)."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                onClick={() => setView('board')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                  view === 'board'
                    ? 'bg-[#0B1628] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Board
              </button>
              <button
                onClick={() => setView('table')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                  view === 'table'
                    ? 'bg-[#0B1628] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" /> Table
              </button>
            </div>
            {can('projects', 'export') && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can('projects', 'create') && (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> New Project
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project ref, quote, asset ID, customer..."
            className="pl-9"
          />
        </div>
      </Card>

      {view === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
          {BOARD_STAGES.map((stage) => {
            const items = filtered.filter((p) => p.stage === stage);
            return (
              <div
                key={stage}
                className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{stage}</span>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-6">No projects</p>
                ) : (
                  items.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setDetail(p)}
                      className="w-full text-left p-3 rounded-lg bg-white dark:bg-[#0F1C30] border border-slate-200 dark:border-slate-700 hover:border-amber-500/70 transition-colors shadow-xs space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#0B1628] dark:text-amber-400">
                          {p.refCode}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                          {p.documentedCompletionPct}%
                        </span>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {getCustomer(p.customerId)?.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {getAsset(p.assetId)?.assetId} • {p.approvedQuoteRef}
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${p.documentedCompletionPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                        <span>{formatDate(p.plannedEndDate, db.settings.dateFormat)}</span>
                        <span>{formatCurrency(p.quoteAmount, db.settings.currencySymbol)}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState title="No installation projects" description="Create a new project linked to a lift asset." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Project / Quote</th>
                    <th className="py-3 px-4">Customer & Asset</th>
                    <th className="py-3 px-4">Coordinator</th>
                    <th className="py-3 px-4">Progress</th>
                    <th className="py-3 px-4">Stage / Review</th>
                    <th className="py-3 px-4 text-right">Target Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setDetail(p)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0B1628] dark:text-amber-400">{p.refCode}</div>
                        <div className="text-[11px] text-slate-500">{p.approvedQuoteRef}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {getCustomer(p.customerId)?.name}
                        </div>
                        <div className="text-xs text-slate-500">{getAsset(p.assetId)?.assetId}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{p.coordinator}</td>
                      <td className="py-3 px-4 text-xs tabular-nums">{p.documentedCompletionPct}%</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <StatusBadge status={p.stage} />
                          <StatusBadge status={p.reviewStatus} />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums">
                        {formatDate(p.plannedEndDate, db.settings.dateFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Project Detail SlideOver */}
      <SlideOver
        open={!!liveDetail}
        onClose={() => setDetail(null)}
        title={liveDetail?.refCode ?? ''}
        subtitle={
          liveDetail
            ? `${getCustomer(liveDetail.customerId)?.name} • ${getAsset(liveDetail.assetId)?.assetId} (${getSite(liveDetail.siteId)?.name})`
            : ''
        }
      >
        {liveDetail && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge status={liveDetail.stage} />
                <StatusBadge status={liveDetail.reviewStatus} />
              </div>
              <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(liveDetail.quoteAmount, db.settings.currencySymbol)}
              </span>
            </div>

            {/* Stage Actions */}
            {can('projects', 'edit') && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase text-slate-500">Workflow Actions</div>
                <div className="flex flex-wrap gap-2">
                  {liveDetail.stage === 'Quoted' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        updateProject(
                          liveDetail.id,
                          { stage: 'Approved', reviewStatus: 'Approved' },
                          `Approved installation project ${liveDetail.refCode}.`
                        )
                      }
                    >
                      Approve Project
                    </Button>
                  )}
                  {liveDetail.stage === 'Approved' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => updateProject(liveDetail.id, { stage: 'In Progress' })}
                    >
                      Move to In Progress
                    </Button>
                  )}
                  {liveDetail.stage === 'In Progress' && (
                    <Button
                      size="sm"
                      variant="amber"
                      onClick={() =>
                        updateProject(liveDetail.id, {
                          stage: 'Handover Pending',
                          reviewStatus: 'Pending Review',
                        })
                      }
                    >
                      Mark Handover Pending
                    </Button>
                  )}
                  {liveDetail.stage === 'Handover Pending' && can('projects', 'approve') && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => completeProjectHandover(liveDetail.id)}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" /> Document Handover & Activate Lift
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Milestones */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Milestones ({liveDetail.documentedCompletionPct}%)
                </h3>
              </div>
              <div className="space-y-1.5">
                {liveDetail.milestones.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => can('projects', 'edit') && toggleMilestone(liveDetail, m.id)}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {m.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                      )}
                      <div>
                        <div className={`text-xs font-medium ${m.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                          {m.title}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          Planned: {formatDate(m.plannedDate)} {m.completedDate ? `• Done: ${formatDate(m.completedDate)}` : ''}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              {can('projects', 'edit') && (
                <div className="flex gap-2">
                  <Input
                    placeholder="Add milestone title..."
                    value={newMilestone}
                    onChange={(e) => setNewMilestone(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!newMilestone.trim()) return;
                      updateProject(liveDetail.id, {
                        milestones: [
                          ...liveDetail.milestones,
                          { id: uid('ms'), title: newMilestone.trim(), plannedDate: liveDetail.plannedEndDate, done: false },
                        ],
                      });
                      setNewMilestone('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}
            </div>

            {/* Handover Checklist */}
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Administrative Handover Checklist (Demo)
              </h3>
              {liveDetail.handoverChecklist.length === 0 ? (
                <p className="text-xs text-slate-400">No checklist items configured.</p>
              ) : (
                <div className="space-y-1.5">
                  {liveDetail.handoverChecklist.map((hc) => (
                    <label
                      key={hc.id}
                      className="flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={hc.checked}
                        disabled={!can('projects', 'edit')}
                        onChange={() => toggleChecklist(liveDetail, hc.id)}
                        className="rounded border-slate-300 text-amber-600"
                      />
                      <span className={hc.checked ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-200'}>
                        {hc.label}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {/* New Project Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Installation Project">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="Linked Lift Asset" required>
            <Select value={form.assetId} onChange={(e) => setForm((f) => ({ ...f, assetId: e.target.value }))}>
              {db.assets.filter((a) => !a.archived).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.assetId} — {getCustomer(a.customerId)?.name}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Approved Quote Reference" required>
              <Input
                value={form.approvedQuoteRef}
                onChange={(e) => setForm((f) => ({ ...f, approvedQuoteRef: e.target.value }))}
              />
            </FormField>
            <FormField label="Quote Amount (INR)" required>
              <Input
                type="number"
                min={0}
                value={form.quoteAmount}
                onChange={(e) => setForm((f) => ({ ...f, quoteAmount: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Planned Start Date" required>
              <Input
                type="date"
                value={form.plannedStartDate}
                onChange={(e) => setForm((f) => ({ ...f, plannedStartDate: e.target.value }))}
              />
            </FormField>
            <FormField label="Planned End Date" required>
              <Input
                type="date"
                value={form.plannedEndDate}
                onChange={(e) => setForm((f) => ({ ...f, plannedEndDate: e.target.value }))}
              />
            </FormField>
          </div>
          <FormField label="Coordinator" required>
            <Input
              value={form.coordinator}
              onChange={(e) => setForm((f) => ({ ...f, coordinator: e.target.value }))}
            />
          </FormField>
          <FormField label="Administrative Notes">
            <Textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Project</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
