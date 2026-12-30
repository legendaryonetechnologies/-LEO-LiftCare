import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useAppStore } from '../../store/useAppStore';
import { Button, Card, Input, PageHeader, Select, Tabs } from '../../components/ui';
import { deriveAmcStatus } from '../../utils/calculations';
import { formatCurrency, formatDate } from '../../utils/format';
import { exportToCsv, exportToExcel, printCurrentView } from '../../utils/exporters';

export const ReportsPage: React.FC = () => {
  const { db, inBranch, getAsset, getCustomer, getTechnician, notify } = useAppStore();
  const [tab, setTab] = useState('operations');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');

  const inDate = (iso?: string) => {
    if (!iso) return true;
    const d = iso.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const rows = useMemo(() => {
    if (tab === 'operations') {
      return db.tickets
        .filter((t) => !t.archived && inBranch(t.branchId) && inDate(t.reportedTime))
        .filter((t) => groupFilter === 'ALL' || t.status === groupFilter)
        .map((t) => ({
          Ref: t.refCode,
          Asset: getAsset(t.assetId)?.assetId ?? '',
          Customer: getCustomer(t.customerId)?.name ?? '',
          Technician: getTechnician(t.assignedTechnicianId)?.name ?? 'Unassigned',
          Priority: t.priorityLabel,
          Status: t.status,
          ResponseMin: t.responseTimeMinutes ?? '—',
          Date: t.reportedTime.slice(0, 10),
        }));
    }
    if (tab === 'amc') {
      return db.amcs
        .filter((c) => !c.archived && inBranch(c.branchId) && inDate(c.endDate))
        .map((c) => ({
          Ref: c.refCode,
          Asset: getAsset(c.assetId)?.assetId ?? '',
          Customer: getCustomer(c.customerId)?.name ?? '',
          Type: c.contractType,
          Start: c.startDate,
          End: c.endDate,
          FeeINR: c.fee,
          Status: deriveAmcStatus(c, db.settings.amcExpiryWarningDays),
        }));
    }
    return db.invoices
      .filter((i) => !i.archived && inBranch(i.branchId) && inDate(i.issueDate))
      .map((i) => ({
        Ref: i.refCode,
        Customer: getCustomer(i.customerId)?.name ?? '',
        IssueDate: i.issueDate,
        TaxableINR: i.subtotal,
        TaxINR: i.taxTotal,
        GrandTotalINR: i.grandTotal,
        PaidINR: i.paidAmount,
        BalanceINR: i.balanceAmount,
        Status: i.status,
      }));
  }, [tab, db, inBranch, dateFrom, dateTo, groupFilter, getAsset, getCustomer, getTechnician]);

  const chartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of rows) {
      const key = String((r as Record<string, unknown>).Status ?? 'Other');
      map[key] = (map[key] || 0) + 1;
    }
    return Object.entries(map).map(([name, count]) => ({ name, count }));
  }, [rows]);

  const handleExport = (fmt: 'csv' | 'xlsx') => {
    if (fmt === 'csv') exportToCsv(`leo-liftcare-report-${tab}.csv`, rows);
    else exportToExcel(`leo-liftcare-report-${tab}.xlsx`, tab, rows);
    notify('success', `Exported ${rows.length} rows (${fmt.toUpperCase()})`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Report Centre"
        subtitle="Filtered operational, AMC renewal pipeline, and billing ledger reports matching exported rows."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button variant="primary" size="sm" onClick={printCurrentView}>
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      <Tabs
        tabs={[
          { id: 'operations', label: 'Breakdown & Turnaround' },
          { id: 'amc', label: 'AMC Renewal Pipeline' },
          { id: 'financial', label: 'Billing & Collections' },
        ]}
        active={tab}
        onChange={(id) => {
          setTab(id);
          setGroupFilter('ALL');
        }}
      />

      <Card className="p-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">From:</span>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-auto" />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">To:</span>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-auto" />
          </div>
          {tab === 'operations' && (
            <Select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="w-auto">
              <option value="ALL">All Statuses</option>
              {['Open', 'Assigned', 'In Progress', 'Awaiting Review', 'Closed', 'Reopened'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          )}
          <Button variant="ghost" size="sm" onClick={() => { setDateFrom(''); setDateTo(''); setGroupFilter('ALL'); }}>
            Clear filters
          </Button>
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Status Distribution ({rows.length} record{rows.length === 1 ? '' : 's'})
          </h2>
          {tab === 'financial' && (
            <span className="text-xs font-bold text-emerald-600 tabular-nums">
              Total Billed:{' '}
              {formatCurrency(
                rows.reduce((a, r) => a + Number((r as Record<string, unknown>).GrandTotalINR || 0), 0),
                db.settings.currencySymbol
              )}
            </span>
          )}
        </div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#0B1628" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                {rows.length > 0 &&
                  Object.keys(rows[0]).map((h) => (
                    <th key={h} className="py-2.5 px-3">{h}</th>
                  ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td className="py-8 text-center text-slate-400">No rows match the selected filters.</td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    {Object.entries(r).map(([k, v]) => (
                      <td key={k} className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                        {k.endsWith('INR')
                          ? formatCurrency(Number(v), db.settings.currencySymbol)
                          : k === 'Date' || k === 'Start' || k === 'End' || k === 'IssueDate'
                            ? formatDate(String(v), db.settings.dateFormat)
                            : String(v)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
