import React, { useMemo, useState } from 'react';
import { addDays, format } from 'date-fns';
import {
  Plus,
  Search,
  RefreshCw,
  CalendarPlus,
  Download,
  History,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { AmcContract, ContractType } from '../../types/domain';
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
import { daysUntil, formatCurrency, formatDate, todayIso } from '../../utils/format';
import { deriveAmcStatus } from '../../utils/calculations';
import { exportToCsv } from '../../utils/exporters';

const CONTRACT_TYPES: ContractType[] = [
  'Comprehensive',
  'Non-Comprehensive',
  'Preventive Only',
  'Warranty Period',
];

export const AmcPage: React.FC = () => {
  const {
    db,
    can,
    inBranch,
    getCustomer,
    getSite,
    getAsset,
    addAmc,
    renewAmc,
    generateVisitsForAmc,
    createInvoice,
    notify,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<AmcContract | null>(null);
  const [renewOpen, setRenewOpen] = useState<AmcContract | null>(null);
  const [genOpen, setGenOpen] = useState<AmcContract | null>(null);

  const [form, setForm] = useState({
    assetId: db.assets[0]?.id ?? '',
    contractType: 'Comprehensive' as ContractType,
    startDate: todayIso(),
    endDate: format(addDays(new Date(), 365), 'yyyy-MM-dd'),
    includedVisits: 12,
    visitIntervalDays: 30,
    fee: 72000,
    coverageNote: 'Includes scheduled administrative visits as entered.',
  });

  const [renewForm, setRenewForm] = useState({
    startDate: todayIso(),
    endDate: format(addDays(new Date(), 365), 'yyyy-MM-dd'),
    fee: 72000,
    note: 'Annual renewal snapshot',
  });

  const [genForm, setGenForm] = useState({
    technicianId: db.technicians[0]?.id ?? '',
    slot: '09:30 - 11:30',
  });

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.amcs
      .filter((c) => !c.archived && inBranch(c.branchId))
      .map((c) => ({
        ...c,
        computedStatus: deriveAmcStatus(c, db.settings.amcExpiryWarningDays),
        daysLeft: daysUntil(c.endDate),
      }))
      .filter((c) => {
        if (statusFilter !== 'ALL' && c.computedStatus !== statusFilter) return false;
        if (q) {
          const asset = getAsset(c.assetId)?.assetId.toLowerCase() ?? '';
          const cust = getCustomer(c.customerId)?.name.toLowerCase() ?? '';
          return c.refCode.toLowerCase().includes(q) || asset.includes(q) || cust.includes(q);
        }
        return true;
      });
  }, [db.amcs, db.settings.amcExpiryWarningDays, inBranch, statusFilter, search, getAsset, getCustomer]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = getAsset(form.assetId);
    if (!asset) return notify('error', 'Select a valid lift asset');
    if (form.endDate <= form.startDate) {
      return notify('error', 'Invalid dates', 'Contract end date must be after start date.');
    }
    addAmc({
      branchId: asset.branchId,
      customerId: asset.customerId,
      siteId: asset.siteId,
      assetId: asset.id,
      contractType: form.contractType,
      startDate: form.startDate,
      endDate: form.endDate,
      includedVisits: Math.max(1, Number(form.includedVisits) || 1),
      visitIntervalDays: Math.max(7, Number(form.visitIntervalDays) || 30),
      fee: Math.max(0, Number(form.fee) || 0),
      coverageNote: form.coverageNote,
      renewalDate: form.endDate,
      status: 'Active',
    });
    setCreateOpen(false);
  };

  const handleInvoiceAmc = (c: AmcContract) => {
    const inv = createInvoice({
      branchId: c.branchId,
      customerId: c.customerId,
      siteId: c.siteId,
      assetId: c.assetId,
      linkedEntityType: 'AMC',
      linkedEntityId: c.id,
      linkedEntityRef: c.refCode,
      issueDate: todayIso(),
      dueDate: format(addDays(new Date(), 15), 'yyyy-MM-dd'),
      lineItems: [
        {
          id: `li_${Date.now()}`,
          description: `${c.contractType} AMC Fee — ${getAsset(c.assetId)?.assetId ?? ''} (${c.refCode})`,
          sourceType: 'AMC',
          qty: 1,
          unit: 'Term',
          rate: c.fee,
          discountPct: 0,
          taxPct: db.settings.defaultTaxRatePct,
        },
      ],
      notes: `Generated from AMC contract ${c.refCode}. Demo document only.`,
      postImmediately: true,
    });
    notify('success', 'AMC Invoice created', `${inv.refCode} posted to billing ledger.`);
  };

  const handleExport = () => {
    exportToCsv(
      'leo-liftcare-amc.csv',
      enriched.map((c) => ({
        RefCode: c.refCode,
        Asset: getAsset(c.assetId)?.assetId ?? '',
        Customer: getCustomer(c.customerId)?.name ?? '',
        Type: c.contractType,
        StartDate: c.startDate,
        EndDate: c.endDate,
        IncludedVisits: c.includedVisits,
        FeeINR: c.fee,
        Status: c.computedStatus,
        Version: c.version,
      }))
    );
    notify('success', `Exported ${enriched.length} AMC rows`);
  };

  const liveDetail = detail ? db.amcs.find((c) => c.id === detail.id) ?? detail : null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="AMC & Warranty"
        subtitle="Track contracts, expiry warnings, renewal snapshots, and generate planned visits from explicit intervals."
        actions={
          <>
            {can('amc', 'export') && (
              <Button variant="secondary" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
            )}
            {can('amc', 'create') && (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Activate AMC
              </Button>
            )}
          </>
        }
      />

      {/* Pipeline Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active', val: enriched.filter((c) => c.computedStatus === 'Active').length, color: 'text-emerald-600' },
          { label: 'Expiring Soon', val: enriched.filter((c) => c.computedStatus === 'Expiring Soon').length, color: 'text-amber-600' },
          { label: 'Expired', val: enriched.filter((c) => c.computedStatus === 'Expired').length, color: 'text-rose-600' },
          {
            label: 'Renewal Pipeline',
            val: formatCurrency(
              enriched
                .filter((c) => c.computedStatus === 'Expiring Soon' || c.computedStatus === 'Expired')
                .reduce((a, b) => a + b.fee, 0),
              db.settings.currencySymbol
            ),
            color: 'text-[#0B1628] dark:text-amber-400',
          },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{kpi.label}</div>
            <div className={`text-xl font-bold mt-1 tabular-nums ${kpi.color}`}>{kpi.val}</div>
          </Card>
        ))}
      </div>

      <Card className="p-3">
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search AMC ref, asset ID, customer..."
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto min-w-[160px]">
            <option value="ALL">All Statuses</option>
            {['Active', 'Expiring Soon', 'Expired', 'Renewed', 'Draft', 'Cancelled'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {enriched.length === 0 ? (
          <EmptyState title="No AMC contracts match" description="Activate a new AMC contract linked to a lift asset." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-3 px-4">Contract / Ver</th>
                  <th className="py-3 px-4">Asset & Customer</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Visits / Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {enriched.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setDetail(c)}
                        className="font-bold text-[#0B1628] dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        {c.refCode}
                      </button>
                      <div className="text-[11px] text-slate-500">v{c.version}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {getAsset(c.assetId)?.assetId}
                      </div>
                      <div className="text-xs text-slate-500">{getCustomer(c.customerId)?.name}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">{c.contractType}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      <div>
                        {formatDate(c.startDate, db.settings.dateFormat)} → {formatDate(c.endDate, db.settings.dateFormat)}
                      </div>
                      {c.daysLeft !== null && (c.computedStatus === 'Expiring Soon' || c.computedStatus === 'Expired') && (
                        <div className={c.daysLeft < 0 ? 'text-rose-600 font-semibold' : 'text-amber-600 font-semibold'}>
                          {c.daysLeft < 0 ? `${Math.abs(c.daysLeft)}d overdue` : `${c.daysLeft}d remaining`}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      <div>{c.includedVisits} visits (every {c.visitIntervalDays}d)</div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatCurrency(c.fee, db.settings.currencySymbol)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={c.computedStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {can('visits', 'create') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Generate planned visits"
                            onClick={() => {
                              setGenForm({
                                technicianId:
                                  db.technicians.find((t) => t.branchId === c.branchId)?.id ??
                                  db.technicians[0]?.id ??
                                  '',
                                slot: '09:30 - 11:30',
                              });
                              setGenOpen(c);
                            }}
                          >
                            <CalendarPlus className="w-3.5 h-3.5 text-sky-600" />
                          </Button>
                        )}
                        {can('amc', 'approve') && c.computedStatus !== 'Renewed' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Renew contract"
                            onClick={() => {
                              const nextStart = c.endDate;
                              setRenewForm({
                                startDate: nextStart,
                                endDate: format(addDays(new Date(nextStart), 365), 'yyyy-MM-dd'),
                                fee: c.fee,
                                note: `Renewed from ${c.refCode}`,
                              });
                              setRenewOpen(c);
                            }}
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                          </Button>
                        )}
                        {can('billing', 'create') && c.fee > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Create AMC Invoice"
                            onClick={() => handleInvoiceAmc(c)}
                          >
                            <ReceiptIndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Contract Detail & Version History */}
      <SlideOver
        open={!!liveDetail}
        onClose={() => setDetail(null)}
        title={liveDetail?.refCode ?? ''}
        subtitle={
          liveDetail
            ? `${getAsset(liveDetail.assetId)?.assetId} • ${getSite(liveDetail.siteId)?.name}`
            : ''
        }
      >
        {liveDetail && (
          <div className="space-y-5">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Contract Type</span>
                <span className="font-semibold">{liveDetail.contractType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Period</span>
                <span className="font-semibold tabular-nums">
                  {formatDate(liveDetail.startDate)} → {formatDate(liveDetail.endDate)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Included Visits</span>
                <span className="font-semibold tabular-nums">
                  {liveDetail.includedVisits} visits (every {liveDetail.visitIntervalDays} days)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Contract Fee</span>
                <span className="font-bold tabular-nums">
                  {formatCurrency(liveDetail.fee, db.settings.currencySymbol)}
                </span>
              </div>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <strong>Coverage Note (as entered):</strong> {liveDetail.coverageNote}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-amber-500" /> Contract Version History
              </h3>
              {liveDetail.versionHistory.map((vh) => (
                <div key={vh.version} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span>Version {vh.version}</span>
                    <span className="tabular-nums">{formatCurrency(vh.fee, db.settings.currencySymbol)}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {formatDate(vh.startDate)} → {formatDate(vh.endDate)} • {vh.includedVisits} visits
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{vh.note}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </SlideOver>

      {/* Activate AMC Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Activate AMC / Warranty Contract">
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
            <FormField label="Contract Type">
              <Select
                value={form.contractType}
                onChange={(e) => setForm((f) => ({ ...f, contractType: e.target.value as ContractType }))}
              >
                {CONTRACT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Annual Fee (INR)">
              <Input
                type="number"
                min={0}
                value={form.fee}
                onChange={(e) => setForm((f) => ({ ...f, fee: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Start Date" required>
              <Input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              />
            </FormField>
            <FormField label="End Date" required>
              <Input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              />
            </FormField>
            <FormField label="Included Visits">
              <Input
                type="number"
                min={1}
                max={24}
                value={form.includedVisits}
                onChange={(e) => setForm((f) => ({ ...f, includedVisits: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Visit Interval (Days)">
              <Input
                type="number"
                min={7}
                max={365}
                value={form.visitIntervalDays}
                onChange={(e) => setForm((f) => ({ ...f, visitIntervalDays: Number(e.target.value) }))}
              />
            </FormField>
          </div>
          <FormField label="Coverage Note (no interpretation beyond entered terms)">
            <Textarea
              rows={2}
              value={form.coverageNote}
              onChange={(e) => setForm((f) => ({ ...f, coverageNote: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Contract</Button>
          </div>
        </form>
      </Modal>

      {/* Renew Modal */}
      <Modal
        open={!!renewOpen}
        onClose={() => setRenewOpen(null)}
        title={`Renew ${renewOpen?.refCode ?? ''}`}
        subtitle="Creates a new versioned contract snapshot and marks the prior contract Renewed."
      >
        {renewOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              renewAmc(renewOpen.id, renewForm.startDate, renewForm.endDate, renewForm.fee, renewForm.note);
              setRenewOpen(null);
            }}
            className="space-y-3.5"
          >
            <div className="grid grid-cols-2 gap-3">
              <FormField label="New Start Date" required>
                <Input type="date" value={renewForm.startDate} onChange={(e) => setRenewForm((f) => ({ ...f, startDate: e.target.value }))} />
              </FormField>
              <FormField label="New End Date" required>
                <Input type="date" value={renewForm.endDate} onChange={(e) => setRenewForm((f) => ({ ...f, endDate: e.target.value }))} />
              </FormField>
            </div>
            <FormField label="Renewal Fee (INR)" required>
              <Input type="number" min={0} value={renewForm.fee} onChange={(e) => setRenewForm((f) => ({ ...f, fee: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Snapshot Note">
              <Input value={renewForm.note} onChange={(e) => setRenewForm((f) => ({ ...f, note: e.target.value }))} />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRenewOpen(null)}>Cancel</Button>
              <Button type="submit" variant="amber">Confirm Renewal</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Generate Visits Modal */}
      <Modal
        open={!!genOpen}
        onClose={() => setGenOpen(null)}
        title={`Generate Planned Visits — ${genOpen?.refCode ?? ''}`}
        subtitle={`Creates up to ${genOpen?.includedVisits ?? 0} visits spaced every ${genOpen?.visitIntervalDays ?? 30} days.`}
      >
        {genOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              generateVisitsForAmc(genOpen.id, genForm.technicianId, genForm.slot);
              setGenOpen(null);
            }}
            className="space-y-3.5"
          >
            <FormField label="Assigned Technician" required>
              <Select value={genForm.technicianId} onChange={(e) => setGenForm((f) => ({ ...f, technicianId: e.target.value }))}>
                {db.technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.zone})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Default Slot">
              <Select value={genForm.slot} onChange={(e) => setGenForm((f) => ({ ...f, slot: e.target.value }))}>
                {['08:30 - 10:30', '09:30 - 11:30', '11:30 - 13:30', '14:00 - 16:00', '16:00 - 18:00'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </FormField>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setGenOpen(null)}>Cancel</Button>
              <Button type="submit" variant="primary">Generate Visits</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
