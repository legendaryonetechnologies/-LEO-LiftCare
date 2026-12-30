import React, { useMemo, useState } from 'react';
import { addDays, format } from 'date-fns';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Wrench,
  ReceiptIndianRupee,
  Download,
  RotateCcw,
  CheckCircle2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { BreakdownTicket, TicketPriority, TicketStatus } from '../../types/domain';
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
import { formatCurrency, formatDateTime, todayIso } from '../../utils/format';
import { exportToCsv } from '../../utils/exporters';

const TICKET_COLUMNS: TicketStatus[] = [
  'Open',
  'Assigned',
  'In Progress',
  'Awaiting Review',
  'Closed',
];

export const TicketsPage: React.FC = () => {
  const {
    db,
    can,
    inBranch,
    getCustomer,
    getAsset,
    getTechnician,
    addTicket,
    updateTicket,
    issuePartToTicket,
    createInvoice,
    notify,
  } = useAppStore();

  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<BreakdownTicket | null>(null);

  const [partForm, setPartForm] = useState({ partId: db.parts[0]?.id ?? '', qty: 1 });
  const [reopenReason, setReopenReason] = useState('');

  const [form, setForm] = useState({
    assetId: db.assets[0]?.id ?? '',
    reportedIssue: '',
    priorityLabel: 'Normal' as TicketPriority,
    assignedTechnicianId: '',
    appointmentSlot: '',
    observation: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.tickets.filter((t) => {
      if (t.archived || !inBranch(t.branchId)) return false;
      if (priorityFilter !== 'ALL' && t.priorityLabel !== priorityFilter) return false;
      if (q) {
        const asset = getAsset(t.assetId)?.assetId.toLowerCase() ?? '';
        const cust = getCustomer(t.customerId)?.name.toLowerCase() ?? '';
        return (
          t.refCode.toLowerCase().includes(q) ||
          t.reportedIssue.toLowerCase().includes(q) ||
          asset.includes(q) ||
          cust.includes(q)
        );
      }
      return true;
    });
  }, [db.tickets, inBranch, priorityFilter, search, getAsset, getCustomer]);

  const liveDetail = detail ? db.tickets.find((t) => t.id === detail.id) ?? detail : null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = getAsset(form.assetId);
    if (!asset) return notify('error', 'Select a lift asset');
    if (!form.reportedIssue.trim()) return notify('error', 'Reported issue description is required');
    addTicket({
      branchId: asset.branchId,
      customerId: asset.customerId,
      siteId: asset.siteId,
      assetId: asset.id,
      reportedIssue: form.reportedIssue.trim(),
      reportedTime: new Date().toISOString(),
      assignedTechnicianId: form.assignedTechnicianId || undefined,
      priorityLabel: form.priorityLabel,
      appointmentSlot: form.appointmentSlot || undefined,
      status: form.assignedTechnicianId ? 'Assigned' : 'Open',
      observation: form.observation,
      resolutionNote: '',
      supervisorApproval: 'Pending',
    });
    setCreateOpen(false);
    setForm((f) => ({ ...f, reportedIssue: '', observation: '' }));
  };

  const handleInvoiceTicket = (t: BreakdownTicket) => {
    const items = [
      {
        id: `li_v_${Date.now()}`,
        description: `Service Visit Charge — ${t.refCode} (${getAsset(t.assetId)?.assetId ?? ''})`,
        sourceType: 'Visit Charge' as const,
        qty: 1,
        unit: 'Visit',
        rate: 1500,
        discountPct: 0,
        taxPct: db.settings.defaultTaxRatePct,
      },
      ...t.partsIssued.map((p, idx) => ({
        id: `li_p_${Date.now()}_${idx}`,
        description: `${p.partName} (${p.partSku})`,
        sourceType: 'Parts' as const,
        qty: p.qty,
        unit: 'Nos',
        rate: p.unitPrice,
        discountPct: 0,
        taxPct: db.settings.defaultTaxRatePct,
      })),
    ];
    const inv = createInvoice({
      branchId: t.branchId,
      customerId: t.customerId,
      siteId: t.siteId,
      assetId: t.assetId,
      linkedEntityType: 'Ticket',
      linkedEntityId: t.id,
      linkedEntityRef: t.refCode,
      issueDate: todayIso(),
      dueDate: format(addDays(new Date(), 15), 'yyyy-MM-dd'),
      lineItems: items,
      notes: `Generated from ticket ${t.refCode}. Demo document only.`,
      postImmediately: true,
    });
    notify('success', 'Invoice generated from ticket', inv.refCode);
  };

  const handleExport = () => {
    exportToCsv(
      'leo-liftcare-tickets.csv',
      filtered.map((t) => ({
        RefCode: t.refCode,
        Asset: getAsset(t.assetId)?.assetId ?? '',
        Customer: getCustomer(t.customerId)?.name ?? '',
        Issue: t.reportedIssue,
        Priority: t.priorityLabel,
        Technician: getTechnician(t.assignedTechnicianId)?.name ?? 'Unassigned',
        Status: t.status,
        Approval: t.supervisorApproval,
        ReportedTime: t.reportedTime,
      }))
    );
    notify('success', `Exported ${filtered.length} ticket rows`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Breakdown & Service Tickets"
        subtitle="Administrative ticket tracking only — no repair instructions or emergency response advice."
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
                <List className="w-3.5 h-3.5" /> Queue
              </button>
            </div>
            {can('tickets', 'export') && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can('tickets', 'create') && (
              <Button variant="amber" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Log Ticket
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket ref, issue, asset, customer..."
              className="pl-9"
            />
          </div>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-auto min-w-[150px]">
            <option value="ALL">All Priorities</option>
            {(['Low', 'Normal', 'High', 'Urgent Label'] as TicketPriority[]).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
        </div>
      </Card>

      {view === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
          {TICKET_COLUMNS.map((col) => {
            const items = filtered.filter((t) =>
              col === 'Open' ? t.status === 'Open' || t.status === 'Reopened' : t.status === col
            );
            return (
              <div
                key={col}
                className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{col}</span>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-6">None</p>
                ) : (
                  items.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setDetail(t)}
                      className="w-full text-left p-3 rounded-lg bg-white dark:bg-[#0F1C30] border border-slate-200 dark:border-slate-700 hover:border-amber-500/70 space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#0B1628] dark:text-amber-400">
                          {t.refCode}
                        </span>
                        <StatusBadge status={t.priorityLabel} />
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 font-medium">
                        {t.reportedIssue}
                      </p>
                      <div className="text-[11px] text-slate-500 truncate">
                        {getAsset(t.assetId)?.assetId} • {getTechnician(t.assignedTechnicianId)?.name ?? 'Unassigned'}
                      </div>
                      {t.status === 'Reopened' && <StatusBadge status="Reopened" />}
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
            <EmptyState title="No tickets match" description="Log a new breakdown or service ticket." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Ticket</th>
                    <th className="py-3 px-4">Asset & Issue</th>
                    <th className="py-3 px-4">Technician</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Reported</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filtered.map((t) => (
                    <tr key={t.id} onClick={() => setDetail(t)} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                      <td className="py-3 px-4 font-bold text-[#0B1628] dark:text-amber-400">{t.refCode}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{getAsset(t.assetId)?.assetId}</div>
                        <div className="text-xs text-slate-500 truncate max-w-xs">{t.reportedIssue}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        {getTechnician(t.assignedTechnicianId)?.name ?? 'Unassigned'}
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={t.priorityLabel} /></td>
                      <td className="py-3 px-4"><StatusBadge status={t.status} /></td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums text-slate-500">
                        {formatDateTime(t.reportedTime)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Ticket Detail SlideOver */}
      <SlideOver
        open={!!liveDetail}
        onClose={() => setDetail(null)}
        title={liveDetail?.refCode ?? ''}
        subtitle={
          liveDetail
            ? `${getAsset(liveDetail.assetId)?.assetId} • ${getCustomer(liveDetail.customerId)?.name}`
            : ''
        }
      >
        {liveDetail && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={liveDetail.status} />
              <StatusBadge status={liveDetail.priorityLabel} />
              <StatusBadge status={liveDetail.supervisorApproval} />
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {liveDetail.reportedIssue}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Reported: {formatDateTime(liveDetail.reportedTime)}
              </div>
            </div>

            {/* Assign Technician & Status Actions */}
            {can('tickets', 'edit') && (
              <div className="space-y-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <FormField label="Assigned Technician">
                  <Select
                    value={liveDetail.assignedTechnicianId ?? ''}
                    onChange={(e) => {
                      const tid = e.target.value;
                      updateTicket(
                        liveDetail.id,
                        {
                          assignedTechnicianId: tid || undefined,
                          status: tid && liveDetail.status === 'Open' ? 'Assigned' : liveDetail.status,
                          responseTimeMinutes: liveDetail.responseTimeMinutes ?? 40,
                        },
                        `Assigned technician to ${liveDetail.refCode}.`
                      );
                    }}
                  >
                    <option value="">Unassigned</option>
                    {db.technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>{tech.name} ({tech.zone})</option>
                    ))}
                  </Select>
                </FormField>

                <div className="flex flex-wrap gap-2">
                  {(liveDetail.status === 'Assigned' || liveDetail.status === 'Open' || liveDetail.status === 'Reopened') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => updateTicket(liveDetail.id, { status: 'In Progress' })}
                    >
                      Mark In Progress
                    </Button>
                  )}
                  {liveDetail.status === 'In Progress' && (
                    <Button
                      size="sm"
                      variant="amber"
                      onClick={() => updateTicket(liveDetail.id, { status: 'Awaiting Review' })}
                    >
                      Send for Review
                    </Button>
                  )}
                  {can('tickets', 'approve') && liveDetail.status !== 'Closed' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        updateTicket(
                          liveDetail.id,
                          { status: 'Closed', supervisorApproval: 'Approved', closedAt: new Date().toISOString() },
                          `Approved closure of ticket ${liveDetail.refCode}.`
                        )
                      }
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Close
                    </Button>
                  )}
                  {can('billing', 'create') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleInvoiceTicket(liveDetail)}
                    >
                      <ReceiptIndianRupee className="w-3.5 h-3.5" /> Create Invoice
                    </Button>
                  )}
                </div>

                {liveDetail.status === 'Closed' && (
                  <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Input
                      placeholder="Reason for reopening..."
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (!reopenReason.trim()) return notify('error', 'Enter a reason to reopen');
                        updateTicket(
                          liveDetail.id,
                          { status: 'Reopened', supervisorApproval: 'Pending', reopenedReason: reopenReason.trim() },
                          `Reopened ticket ${liveDetail.refCode}: ${reopenReason.trim()}`
                        );
                        setReopenReason('');
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reopen
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Parts Issued */}
            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-amber-500" /> Parts Issued ({liveDetail.partsIssued.length})
              </h3>
              {liveDetail.partsIssued.map((p) => (
                <div key={p.id} className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60">
                  <div>
                    <div className="font-semibold">{p.partName}</div>
                    <div className="text-[10px] text-slate-500">{p.partSku} • Qty: {p.qty}</div>
                  </div>
                  <span className="font-bold tabular-nums">
                    {formatCurrency(p.qty * p.unitPrice, db.settings.currencySymbol)}
                  </span>
                </div>
              ))}
              {can('tickets', 'edit') && liveDetail.status !== 'Closed' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Select
                    value={partForm.partId}
                    onChange={(e) => setPartForm((f) => ({ ...f, partId: e.target.value }))}
                    className="flex-1 min-w-[180px]"
                  >
                    {db.parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} (Stock: {p.stockQty})
                      </option>
                    ))}
                  </Select>
                  <Input
                    type="number"
                    min={1}
                    value={partForm.qty}
                    onChange={(e) => setPartForm((f) => ({ ...f, qty: Number(e.target.value) }))}
                    className="w-20"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => issuePartToTicket(liveDetail.id, partForm.partId, partForm.qty)}
                  >
                    Issue Part
                  </Button>
                </div>
              )}
            </div>

            <FormField label="Resolution Note">
              <Textarea
                rows={2}
                defaultValue={liveDetail.resolutionNote}
                disabled={!can('tickets', 'edit')}
                onBlur={(e) => {
                  if (e.target.value !== liveDetail.resolutionNote) {
                    updateTicket(liveDetail.id, { resolutionNote: e.target.value });
                  }
                }}
              />
            </FormField>
          </div>
        )}
      </SlideOver>

      {/* Log Ticket Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Log Breakdown / Service Ticket">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="Lift Asset" required>
            <Select value={form.assetId} onChange={(e) => setForm((f) => ({ ...f, assetId: e.target.value }))}>
              {db.assets.filter((a) => !a.archived).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.assetId} — {getCustomer(a.customerId)?.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Reported Issue" required>
            <Input
              value={form.reportedIssue}
              onChange={(e) => setForm((f) => ({ ...f, reportedIssue: e.target.value }))}
              placeholder="e.g. Landing display indicator dimmed on Floor 3"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Priority Label">
              <Select
                value={form.priorityLabel}
                onChange={(e) => setForm((f) => ({ ...f, priorityLabel: e.target.value as TicketPriority }))}
              >
                {(['Low', 'Normal', 'High', 'Urgent Label'] as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Assign Technician (Optional)">
              <Select
                value={form.assignedTechnicianId}
                onChange={(e) => setForm((f) => ({ ...f, assignedTechnicianId: e.target.value }))}
              >
                <option value="">Leave Unassigned</option>
                {db.technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Observation (record-only, no repair instructions)">
            <Textarea
              rows={2}
              value={form.observation}
              onChange={(e) => setForm((f) => ({ ...f, observation: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="amber">Log Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
