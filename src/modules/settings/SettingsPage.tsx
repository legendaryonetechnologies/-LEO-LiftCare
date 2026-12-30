import React, { useState } from 'react';
import { Download, Upload, RotateCcw, ShieldAlert } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { MODULE_LABELS, ROLE_DEFINITIONS, ROLE_ORDER } from '../../config/constants';
import { ModuleKey } from '../../types/domain';
import {
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Input,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '../../components/ui';
import { exportJsonBackup } from '../../utils/exporters';
import { formatDateTime } from '../../utils/format';

export const SettingsPage: React.FC = () => {
  const {
    db,
    role,
    setRole,
    updateSettings,
    restoreBackup,
    resetDemoData,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState('profile');
  const [resetOpen, setResetOpen] = useState(false);

  const [form, setForm] = useState({
    companyName: db.settings.companyName,
    productName: db.settings.productName,
    tagline: db.settings.tagline,
    gstinPlaceholder: db.settings.gstinPlaceholder,
    address: db.settings.address,
    currencySymbol: db.settings.currencySymbol,
    defaultTaxRatePct: db.settings.defaultTaxRatePct,
    amcExpiryWarningDays: db.settings.amcExpiryWarningDays,
    workingHoursLabel: db.settings.workingHoursLabel,
    invoiceTerms: db.settings.invoiceTerms,
    dateFormat: db.settings.dateFormat,
  });

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      restoreBackup(parsed);
    } catch {
      notify('error', 'Invalid JSON file', 'Could not parse backup file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Administration"
        subtitle="Manage brand profile, tax/invoice defaults, demo role permissions, local backup/restore, and audit history."
      />

      <Tabs
        tabs={[
          { id: 'profile', label: 'Company & Billing' },
          { id: 'roles', label: 'Demo Roles Matrix' },
          { id: 'branches', label: 'Branches & Team' },
          { id: 'data', label: 'Backup & Reset' },
          { id: 'audit', label: 'Audit Log', count: db.auditLog.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'profile' && (
        <Card className="p-5">
          <form onSubmit={handleSaveProfile} className="space-y-4 max-w-3xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Product Name">
                <Input value={form.productName} onChange={(e) => setForm((f) => ({ ...f, productName: e.target.value }))} />
              </FormField>
              <FormField label="Company Name">
                <Input value={form.companyName} onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))} />
              </FormField>
              <FormField label="Tagline">
                <Input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))} />
              </FormField>
              <FormField label="GSTIN Placeholder (Demo)">
                <Input value={form.gstinPlaceholder} onChange={(e) => setForm((f) => ({ ...f, gstinPlaceholder: e.target.value }))} />
              </FormField>
              <FormField label="Currency Symbol">
                <Input value={form.currencySymbol} onChange={(e) => setForm((f) => ({ ...f, currencySymbol: e.target.value }))} />
              </FormField>
              <FormField label="Default Tax Rate % (Demo)">
                <Input type="number" min={0} max={50} value={form.defaultTaxRatePct} onChange={(e) => setForm((f) => ({ ...f, defaultTaxRatePct: Number(e.target.value) }))} />
              </FormField>
              <FormField label="AMC Expiry Warning Days">
                <Input type="number" min={7} max={180} value={form.amcExpiryWarningDays} onChange={(e) => setForm((f) => ({ ...f, amcExpiryWarningDays: Number(e.target.value) }))} />
              </FormField>
              <FormField label="Date Format">
                <Select value={form.dateFormat} onChange={(e) => setForm((f) => ({ ...f, dateFormat: e.target.value as typeof f.dateFormat }))}>
                  <option value="dd MMM yyyy">30 Dec 2026</option>
                  <option value="dd/MM/yyyy">30/12/2026</option>
                  <option value="yyyy-MM-dd">2026-12-30</option>
                </Select>
              </FormField>
            </div>
            <FormField label="Office Address">
              <Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            </FormField>
            <FormField label="Working Hours Label">
              <Input value={form.workingHoursLabel} onChange={(e) => setForm((f) => ({ ...f, workingHoursLabel: e.target.value }))} />
            </FormField>
            <FormField label="Printable Demo Invoice Terms">
              <Textarea rows={2} value={form.invoiceTerms} onChange={(e) => setForm((f) => ({ ...f, invoiceTerms: e.target.value }))} />
            </FormField>
            <Button type="submit" variant="primary">Save Settings</Button>
          </form>
        </Card>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <strong>Demo roles — not secure authentication.</strong> Role switching updates visible routes and actions in-browser only.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {ROLE_ORDER.map((rk) => {
              const def = ROLE_DEFINITIONS[rk];
              const active = role === rk;
              return (
                <button
                  key={rk}
                  onClick={() => setRole(rk)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B1628] text-white border-amber-500 ring-2 ring-amber-500/40'
                      : 'bg-white dark:bg-[#0F1C30] border-slate-200 dark:border-slate-800 hover:border-amber-400'
                  }`}
                >
                  <div className="text-xs font-bold">{def.label}</div>
                  <p className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {def.description}
                  </p>
                </button>
              );
            })}
          </div>
          <Card className="p-4 overflow-x-auto">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Active Role Permissions — {ROLE_DEFINITIONS[role].label}
            </h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2 pr-4">Module</th>
                  <th className="py-2">Allowed Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(Object.keys(MODULE_LABELS) as ModuleKey[]).map((mk) => (
                  <tr key={mk}>
                    <td className="py-2 pr-4 font-medium">{MODULE_LABELS[mk]}</td>
                    <td className="py-2">
                      {ROLE_DEFINITIONS[role].permissions[mk].length === 0 ? (
                        <span className="text-slate-400">No access</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {ROLE_DEFINITIONS[role].permissions[mk].map((act) => (
                            <span key={act} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium">
                              {act}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'branches' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Branches ({db.branches.length})</h3>
            {db.branches.map((b) => (
              <div key={b.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 text-xs">
                <div className="font-bold text-slate-900 dark:text-white">{b.code} — {b.name}</div>
                <div className="text-slate-500 mt-0.5">{b.address}</div>
                <div className="text-slate-400 mt-0.5">Lead: {b.managerName} • {b.phonePlaceholder}</div>
              </div>
            ))}
          </Card>
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Technicians ({db.technicians.length})</h3>
            {db.technicians.map((t) => (
              <div key={t.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 text-xs flex justify-between items-center">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{t.name} ({t.code})</div>
                  <div className="text-slate-500">{t.zone} • {t.specialtyLabel}</div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 tabular-nums">
                  {t.dailyCapacityVisits}/day
                </span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export JSON Backup</h3>
            <p className="text-xs text-slate-500">
              Download the complete local workspace state including settings, assets, contracts, invoices, and audit log.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                exportJsonBackup(`leo-liftcare-backup-${new Date().toISOString().slice(0, 10)}.json`, db);
                notify('success', 'Backup downloaded');
              }}
            >
              <Download className="w-3.5 h-3.5" /> Download Backup
            </Button>
          </Card>
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Restore JSON Backup</h3>
            <p className="text-xs text-slate-500">
              Validates schema version and entity relationships before replacing local records. Invalid files fail safely.
            </p>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-3.5 h-3.5" /> Choose Backup JSON
              <input type="file" accept=".json" onChange={handleRestoreFile} className="sr-only" />
            </label>
          </Card>
          <Card className="p-4 space-y-3 border-rose-200 dark:border-rose-900/60">
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
            <p className="text-xs text-slate-500">
              Clears your local edits and restores the initial realistic Tamil Nadu elevator demo fixtures.
            </p>
            <Button variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Module</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Ref</th>
                <th className="py-2">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.auditLog.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3 tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(a.timestamp)}</td>
                  <td className="py-2 pr-3">{a.role}</td>
                  <td className="py-2 pr-3">{a.module}</td>
                  <td className="py-2 pr-3 font-semibold">{a.action}</td>
                  <td className="py-2 pr-3 tabular-nums">{a.entityRef}</td>
                  <td className="py-2 text-slate-600 dark:text-slate-300">{a.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset all demo data?"
        message="This will permanently erase your local changes and reload the initial seed dataset for LEO LiftCare."
        confirmLabel="Yes, Reset Data"
        danger
      />
    </div>
  );
};
