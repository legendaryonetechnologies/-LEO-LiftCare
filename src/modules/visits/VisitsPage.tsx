import React, { useMemo, useState } from 'react';
import { addDays, format, startOfWeek } from 'date-fns';
import {
  Plus,
  Calendar,
  List,
  Search,
  CheckCircle2,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ServiceVisit, VisitStatus } from '../../types/domain';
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
import { checkTechnicianCapacity } from '../../utils/calculations';
import { formatDate, todayIso } from '../../utils/format';
import { exportToCsv } from '../../utils/exporters';
import { uid } from '../../utils/id';

const SLOTS = ['08:30 - 10:30', '09:30 - 11:30', '11:30 - 13:30', '14:00 - 16:00', '16:00 - 18:00'];

export const VisitsPage: React.FC = () => {
  const {
    db,
    can,
    inBranch,
    getCustomer,
    getAsset,
    getTechnician,
    addVisit,
    updateVisit,
    notify,
  } = useAppStore();

  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<ServiceVisit | null>(null);

  const [form, setForm] = useState({
    contractId: db.amcs[0]?.id ?? '',
    technicianId: db.technicians[0]?.id ?? '',
    scheduledDate: todayIso(),
    scheduledSlot: SLOTS[1],
    checklistTemplate: db.settings.checklistTemplates[0] ?? 'Monthly Routine Administrative Log',
    visitObservations: '',
    followUpDate: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.visits.filter((v) => {
      if (v.archived || !inBranch(v.branchId)) return false;
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (q) {
        const asset = getAsset(v.assetId)?.assetId.toLowerCase() ?? '';
        const tech = getTechnician(v.technicianId)?.name.toLowerCase() ?? '';
        return v.refCode.toLowerCase().includes(q) || asset.includes(q) || tech.includes(q);
      }
      return true;
    });
  }, [db.visits, inBranch, statusFilter, search, getAsset, getTechnician]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekAnchor, i)),
    [weekAnchor]
  );

  const capacityCheck = useMemo(() => {
    const tech = getTechnician(form.technicianId);
    if (!tech) return null;
    return checkTechnicianCapacity(
      db.visits,
      form.technicianId,
      form.scheduledDate,
      form.scheduledSlot,
      tech.dailyCapacityVisits
    );
  }, [db.visits, form.technicianId, form.scheduledDate, form.scheduledSlot, getTechnician]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const amc = db.amcs.find((c) => c.id === form.contractId);
    if (!amc) return notify('error', 'Select an AMC contract');
    if (capacityCheck?.conflictSlot) {
      return notify('error', 'Slot conflict', 'Technician already has a visit booked in this slot.');
    }
    addVisit({
      branchId: amc.branchId,
      customerId: amc.customerId,
      siteId: amc.siteId,
      assetId: amc.assetId,
      contractId: amc.id,
      technicianId: form.technicianId,
      scheduledDate: form.scheduledDate,
      scheduledSlot: form.scheduledSlot,
      checklistTemplate: form.checklistTemplate,
      checklist: [
        { id: uid('vc'), label: 'Site check-in logged', status: 'Pending' },
        { id: uid('vc'), label: 'Administrative visual log recorded', status: 'Pending' },
        { id: uid('vc'), label: 'Customer acknowledgment noted', status: 'Pending' },
      ],
      visitObservations: form.visitObservations,
      followUpDate: form.followUpDate || undefined,
      status: form.scheduledDate < todayIso() ? 'Overdue' : 'Scheduled',
      supervisorReview: 'Pending',
    });
    setCreateOpen(false);
  };

  const liveDetail = detail ? db.visits.find((v) => v.id === detail.id) ?? detail : null;

  const handleExport = () => {
    exportToCsv(
      'leo-liftcare-visits.csv',
      filtered.map((v) => ({
        RefCode: v.refCode,
        Asset: getAsset(v.assetId)?.assetId ?? '',
        Customer: getCustomer(v.customerId)?.name ?? '',
        Technician: getTechnician(v.technicianId)?.name ?? '',
        Date: v.scheduledDate,
        Slot: v.scheduledSlot,
        Status: v.status,
        Review: v.supervisorReview,
      }))
    );
    notify('success', `Exported ${filtered.length} visit rows`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Service Visit Planner"
        subtitle="Capacity-aware schedule, documented checklist logs, and supervisor review (no maintenance procedures)."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                onClick={() => setView('calendar')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                  view === 'calendar'
                    ? 'bg-[#0B1628] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" /> Week View
              </button>
              <button
                onClick={() => setView('list')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                  view === 'list'
                    ? 'bg-[#0B1628] text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" /> Queue
              </button>
            </div>
            {can('visits', 'export') && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can('visits', 'create') && (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Schedule Visit
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2.5 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search visit ref, asset, technician..."
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[150px]">
              <option value="ALL">All Statuses</option>
              {(['Scheduled', 'In Progress', 'Awaiting Review', 'Completed', 'Overdue', 'Cancelled'] as VisitStatus[]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          {view === 'calendar' && (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setWeekAnchor((d) => addDays(d, -7))}>
                Prev
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setWeekAnchor(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
                This Week
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setWeekAnchor((d) => addDays(d, 7))}>
                Next
              </Button>
            </div>
          )}
        </div>
      </Card>

      {view === 'calendar' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {weekDays.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const isToday = iso === todayIso();
            const dayVisits = filtered.filter((v) => v.scheduledDate === iso);
            return (
              <div
                key={iso}
                className={`rounded-xl border p-2.5 min-h-[180px] space-y-2 ${
                  isToday
                    ? 'bg-amber-50/50 dark:bg-amber-900/10 border-amber-400/70'
                    : 'bg-white dark:bg-[#0F1C30] border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      {format(day, 'EEE')}
                    </div>
                    <div className={`text-sm font-bold tabular-nums ${isToday ? 'text-amber-600' : 'text-slate-800 dark:text-slate-100'}`}>
                      {format(day, 'dd MMM')}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                    {dayVisits.length}
                  </span>
                </div>
                {dayVisits.length === 0 ? (
                  <p className="text-[10px] text-slate-400 text-center py-6">Open</p>
                ) : (
                  dayVisits.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setDetail(v)}
                      className="w-full text-left p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-amber-500 space-y-1 cursor-pointer"
                    >
                      <div className="text-[11px] font-bold text-[#0B1628] dark:text-amber-400 truncate">
                        {getAsset(v.assetId)?.assetId}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {getTechnician(v.technicianId)?.name}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">{v.scheduledSlot}</div>
                      <StatusBadge status={v.status} />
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
            <EmptyState title="No visits scheduled" description="Schedule a visit or generate planned visits from AMC contracts." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Visit Ref</th>
                    <th className="py-3 px-4">Asset & Customer</th>
                    <th className="py-3 px-4">Technician</th>
                    <th className="py-3 px-4">Date & Slot</th>
                    <th className="py-3 px-4">Status / Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filtered.map((v) => (
                    <tr key={v.id} onClick={() => setDetail(v)} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                      <td className="py-3 px-4 font-bold text-[#0B1628] dark:text-amber-400">{v.refCode}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{getAsset(v.assetId)?.assetId}</div>
                        <div className="text-xs text-slate-500">{getCustomer(v.customerId)?.name}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {getTechnician(v.technicianId)?.name}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        <div>{formatDate(v.scheduledDate, db.settings.dateFormat)}</div>
                        <div className="text-slate-400">{v.scheduledSlot}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <StatusBadge status={v.status} />
                          <StatusBadge status={v.supervisorReview} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Visit Detail SlideOver */}
      <SlideOver
        open={!!liveDetail}
        onClose={() => setDetail(null)}
        title={liveDetail?.refCode ?? ''}
        subtitle={
          liveDetail
            ? `${getAsset(liveDetail.assetId)?.assetId} • ${formatDate(liveDetail.scheduledDate)} (${liveDetail.scheduledSlot})`
            : ''
        }
      >
        {liveDetail && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <StatusBadge status={liveDetail.status} />
              <StatusBadge status={liveDetail.supervisorReview} />
            </div>

            {can('visits', 'edit') && (
              <div className="flex flex-wrap gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                {liveDetail.status !== 'Completed' && liveDetail.status !== 'Awaiting Review' && (
                  <Button
                    size="sm"
                    variant="amber"
                    onClick={() => updateVisit(liveDetail.id, { status: 'Awaiting Review' })}
                  >
                    Submit for Supervisor Review
                  </Button>
                )}
                {can('visits', 'approve') && liveDetail.status !== 'Completed' && (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      updateVisit(
                        liveDetail.id,
                        { status: 'Completed', supervisorReview: 'Approved', completedAt: new Date().toISOString() },
                        `Approved and completed visit ${liveDetail.refCode}.`
                      )
                    }
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Complete
                  </Button>
                )}
                {can('visits', 'review') && liveDetail.supervisorReview !== 'Flagged' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateVisit(liveDetail.id, { supervisorReview: 'Flagged' }, `Flagged visit ${liveDetail.refCode} for follow-up.`)
                    }
                  >
                    Flag Follow-up
                  </Button>
                )}
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Documented Checklist — {liveDetail.checklistTemplate}
              </h3>
              <div className="space-y-1.5">
                {liveDetail.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                    <Select
                      value={item.status}
                      disabled={!can('visits', 'edit')}
                      onChange={(e) => {
                        const next = liveDetail.checklist.map((c) =>
                          c.id === item.id ? { ...c, status: e.target.value as typeof c.status } : c
                        );
                        updateVisit(liveDetail.id, { checklist: next });
                      }}
                      className="w-auto py-1 text-xs"
                    >
                      {['Pending', 'Recorded', 'Issue Noted', 'N/A'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            </div>

            <FormField label="Visit Observations (administrative log only)">
              <Textarea
                rows={3}
                defaultValue={liveDetail.visitObservations}
                disabled={!can('visits', 'edit')}
                onBlur={(e) => {
                  if (e.target.value !== liveDetail.visitObservations) {
                    updateVisit(liveDetail.id, { visitObservations: e.target.value });
                  }
                }}
              />
            </FormField>
          </div>
        )}
      </SlideOver>

      {/* Schedule Visit Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Service Visit">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="AMC Contract & Asset" required>
            <Select value={form.contractId} onChange={(e) => setForm((f) => ({ ...f, contractId: e.target.value }))}>
              {db.amcs.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.refCode} — {getAsset(c.assetId)?.assetId} ({getCustomer(c.customerId)?.name})
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Assigned Technician" required>
            <Select value={form.technicianId} onChange={(e) => setForm((f) => ({ ...f, technicianId: e.target.value }))}>
              {db.technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (Cap: {t.dailyCapacityVisits}/day)
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Date" required>
              <Input
                type="date"
                value={form.scheduledDate}
                onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))}
              />
            </FormField>
            <FormField label="Slot" required>
              <Select value={form.scheduledSlot} onChange={(e) => setForm((f) => ({ ...f, scheduledSlot: e.target.value }))}>
                {SLOTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </FormField>
          </div>
          {capacityCheck && (capacityCheck.conflictSlot || capacityCheck.exceedsCapacity) && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {capacityCheck.conflictSlot
                  ? 'Slot conflict: This technician already has a visit booked in this slot.'
                  : `Capacity warning: Technician already has ${capacityCheck.dailyCount} visit(s) scheduled on this day.`}
              </span>
            </div>
          )}
          <FormField label="Checklist Template">
            <Select
              value={form.checklistTemplate}
              onChange={(e) => setForm((f) => ({ ...f, checklistTemplate: e.target.value }))}
            >
              {db.settings.checklistTemplates.map((tpl) => (
                <option key={tpl} value={tpl}>{tpl}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Initial Observations">
            <Textarea
              rows={2}
              value={form.visitObservations}
              onChange={(e) => setForm((f) => ({ ...f, visitObservations: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={capacityCheck?.conflictSlot}>
              Schedule Visit
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
