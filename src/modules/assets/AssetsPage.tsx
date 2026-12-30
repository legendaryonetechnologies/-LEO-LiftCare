import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  Building2,
  MapPin,
  FileText,
  Archive,
  RotateCcw,
  Eye,
  Edit3,
  Clock,
  ShieldCheck,
  AlertOctagon,
  HardHat,
  CalendarClock,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { LiftAsset, LiftStatus } from '../../types/domain';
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
  Tabs,
  Textarea,
} from '../../components/ui';
import { formatDate, todayIso } from '../../utils/format';
import { exportToCsv, exportToExcel, parseSpreadsheetFile } from '../../utils/exporters';

const LIFT_TYPES: LiftAsset['liftTypeLabel'][] = [
  'Passenger',
  'Freight / Goods',
  'Hospital Bed',
  'Home / Villa',
  'Dumbwaiter',
  'Panorama',
];

const LIFT_STATUSES: LiftStatus[] = [
  'Active',
  'Under Installation',
  'Handover Pending',
  'On Hold',
  'Decommissioned',
];

export const AssetsPage: React.FC = () => {
  const {
    db,
    can,
    branchId,
    inBranch,
    getCustomer,
    getSite,
    getBranch,
    addCustomer,
    addSite,
    addAsset,
    updateAsset,
    archiveAsset,
    addAssetDocument,
    notify,
  } = useAppStore();

  const [tab, setTab] = useState('assets');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<LiftAsset | null>(null);
  const [detailAsset, setDetailAsset] = useState<LiftAsset | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'Handover Record' as const,
    referenceCode: '',
    note: '',
  });

  // Form state for Asset
  const defaultBranch = branchId === 'ALL' ? db.branches[0]?.id ?? 'br_chn' : branchId;
  const [assetForm, setAssetForm] = useState({
    branchId: defaultBranch,
    customerId: db.customers[0]?.id ?? '',
    siteId: db.sites[0]?.id ?? '',
    assetId: '',
    liftTypeLabel: 'Passenger' as LiftAsset['liftTypeLabel'],
    model: db.settings.liftModels[0] ?? 'LO-MRL-8P (884 kg)',
    serialPlaceholder: '',
    floorCount: 6,
    installationDate: todayIso(),
    warrantyEnd: '',
    status: 'Under Installation' as LiftStatus,
    siteNotes: '',
  });
  const [assetError, setAssetError] = useState('');

  // Customer form
  const [custForm, setCustForm] = useState({
    branchId: defaultBranch,
    name: '',
    customerType: 'Commercial' as const,
    contactAlias: '',
    phonePlaceholder: '',
    emailPlaceholder: '',
    gstinPlaceholder: 'UNREGISTERED (DEMO)',
    billingAddress: '',
  });

  // Site form
  const [siteForm, setSiteForm] = useState({
    branchId: defaultBranch,
    customerId: db.customers[0]?.id ?? '',
    name: '',
    locationLabel: '',
    siteCoordinator: '',
    accessNotes: '',
  });

  // Import state
  const [importPreview, setImportPreview] = useState<Record<string, string>[]>([]);
  const [importError, setImportError] = useState('');

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.assets.filter((a) => {
      if (!inBranch(a.branchId)) return false;
      if (showArchived ? !a.archived : a.archived) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && a.liftTypeLabel !== typeFilter) return false;
      if (q) {
        const cust = getCustomer(a.customerId)?.name.toLowerCase() ?? '';
        const site = getSite(a.siteId)?.name.toLowerCase() ?? '';
        return (
          a.assetId.toLowerCase().includes(q) ||
          a.refCode.toLowerCase().includes(q) ||
          a.model.toLowerCase().includes(q) ||
          a.serialPlaceholder.toLowerCase().includes(q) ||
          cust.includes(q) ||
          site.includes(q)
        );
      }
      return true;
    });
  }, [db.assets, inBranch, showArchived, statusFilter, typeFilter, search, getCustomer, getSite]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.customers.filter((c) => {
      if (!inBranch(c.branchId)) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.refCode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.customers, inBranch, search]);

  const openNewAsset = () => {
    const cust = db.customers.find((c) => inBranch(c.branchId)) ?? db.customers[0];
    const site = db.sites.find((s) => s.customerId === cust?.id) ?? db.sites[0];
    setEditingAsset(null);
    setAssetError('');
    setAssetForm({
      branchId: cust?.branchId ?? defaultBranch,
      customerId: cust?.id ?? '',
      siteId: site?.id ?? '',
      assetId: `LIFT-NEW-${String(db.assets.length + 1).padStart(3, '0')}`,
      liftTypeLabel: 'Passenger',
      model: db.settings.liftModels[0] ?? 'LO-MRL-8P (884 kg)',
      serialPlaceholder: `SER-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
      floorCount: 6,
      installationDate: todayIso(),
      warrantyEnd: '',
      status: 'Under Installation',
      siteNotes: '',
    });
    setAssetModalOpen(true);
  };

  const openEditAsset = (a: LiftAsset) => {
    setEditingAsset(a);
    setAssetError('');
    setAssetForm({
      branchId: a.branchId,
      customerId: a.customerId,
      siteId: a.siteId,
      assetId: a.assetId,
      liftTypeLabel: a.liftTypeLabel,
      model: a.model,
      serialPlaceholder: a.serialPlaceholder,
      floorCount: a.floorCount,
      installationDate: a.installationDate,
      warrantyEnd: a.warrantyEnd,
      status: a.status,
      siteNotes: a.siteNotes,
    });
    setAssetModalOpen(true);
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.assetId.trim()) return setAssetError('Asset ID is required.');
    if (!assetForm.customerId || !assetForm.siteId) {
      return setAssetError('Select both a customer and a linked site.');
    }
    if (assetForm.floorCount < 1 || assetForm.floorCount > 120) {
      return setAssetError('Floor count must be between 1 and 120.');
    }
    if (assetForm.warrantyEnd && assetForm.warrantyEnd < assetForm.installationDate) {
      return setAssetError('Warranty end date cannot precede installation date.');
    }

    if (editingAsset) {
      updateAsset(editingAsset.id, assetForm);
      if (detailAsset?.id === editingAsset.id) {
        setDetailAsset({ ...detailAsset, ...assetForm });
      }
      setAssetModalOpen(false);
    } else {
      const created = addAsset(assetForm);
      if (created) setAssetModalOpen(false);
    }
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custForm.name.trim()) return notify('error', 'Customer name is required');
    const created = addCustomer(custForm);
    setCustomerModalOpen(false);
    setCustForm({
      branchId: defaultBranch,
      name: '',
      customerType: 'Commercial',
      contactAlias: '',
      phonePlaceholder: '',
      emailPlaceholder: '',
      gstinPlaceholder: 'UNREGISTERED (DEMO)',
      billingAddress: '',
    });
    setSiteForm((s) => ({ ...s, customerId: created.id, branchId: created.branchId }));
  };

  const handleSaveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteForm.name.trim() || !siteForm.customerId) {
      return notify('error', 'Site name and customer are required');
    }
    addSite(siteForm);
    setSiteModalOpen(false);
    setSiteForm({
      branchId: defaultBranch,
      customerId: db.customers[0]?.id ?? '',
      name: '',
      locationLabel: '',
      siteCoordinator: '',
      accessNotes: '',
    });
  };

  const handleExport = (format: 'csv' | 'xlsx') => {
    const rows = filteredAssets.map((a) => ({
      RefCode: a.refCode,
      AssetID: a.assetId,
      Branch: getBranch(a.branchId)?.code ?? a.branchId,
      Customer: getCustomer(a.customerId)?.name ?? '',
      Site: getSite(a.siteId)?.name ?? '',
      Type: a.liftTypeLabel,
      Model: a.model,
      SerialPlaceholder: a.serialPlaceholder,
      Floors: a.floorCount,
      InstallDate: a.installationDate,
      WarrantyEnd: a.warrantyEnd,
      Status: a.status,
    }));
    if (format === 'csv') exportToCsv('leo-liftcare-assets.csv', rows);
    else exportToExcel('leo-liftcare-assets.xlsx', 'LiftAssets', rows);
    notify('success', `Exported ${rows.length} lift asset rows (${format.toUpperCase()})`);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        setImportError('No data rows found in spreadsheet.');
        return;
      }
      setImportPreview(parsed.rows.slice(0, 20));
    } catch {
      setImportError('Could not read file. Use CSV or XLSX format.');
    }
  };

  const confirmImport = () => {
    let added = 0;
    let skipped = 0;
    for (const row of importPreview) {
      const assetId = (row.AssetID || row.assetId || '').trim();
      const customerId = db.customers[0]?.id;
      const siteId = db.sites.find((s) => s.customerId === customerId)?.id;
      if (!assetId || !customerId || !siteId) {
        skipped++;
        continue;
      }
      const res = addAsset({
        branchId: defaultBranch,
        customerId,
        siteId,
        assetId,
        liftTypeLabel: 'Passenger',
        model: row.Model || row.model || db.settings.liftModels[0],
        serialPlaceholder: row.SerialPlaceholder || `SER-IMP-${Math.floor(1000 + Math.random() * 9000)}`,
        floorCount: Math.max(1, Number(row.Floors || row.floorCount || 4)),
        installationDate: todayIso(),
        warrantyEnd: '',
        status: 'Active',
        siteNotes: 'Imported from CSV/XLSX (demo).',
      });
      if (res) added++;
      else skipped++;
    }
    notify('info', 'Import complete', `Added ${added} asset(s), skipped ${skipped}.`);
    setImportPreview([]);
    setImportModalOpen(false);
  };

  // Linked entities for SlideOver detail
  const liveDetailAsset = detailAsset ? db.assets.find((a) => a.id === detailAsset.id) ?? detailAsset : null;
  const assetProjects = liveDetailAsset ? db.projects.filter((p) => p.assetId === liveDetailAsset.id) : [];
  const assetAmcs = liveDetailAsset ? db.amcs.filter((c) => c.assetId === liveDetailAsset.id) : [];
  const assetVisits = liveDetailAsset ? db.visits.filter((v) => v.assetId === liveDetailAsset.id) : [];
  const assetTickets = liveDetailAsset ? db.tickets.filter((t) => t.assetId === liveDetailAsset.id) : [];

  const availableSitesForAsset = db.sites.filter((s) => s.customerId === assetForm.customerId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customers & Lift Assets"
        subtitle="Multi-asset site register, linked history timeline, and document metadata (demo records only)."
        actions={
          <>
            {can('assets', 'export') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="w-3.5 h-3.5" /> CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="w-3.5 h-3.5" /> Excel
                </Button>
              </>
            )}
            {can('assets', 'create') && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setImportModalOpen(true)}>
                  <Upload className="w-3.5 h-3.5" /> Import
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setCustomerModalOpen(true)}>
                  <Building2 className="w-3.5 h-3.5" /> + Customer
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setSiteModalOpen(true)}>
                  <MapPin className="w-3.5 h-3.5" /> + Site
                </Button>
                <Button variant="primary" size="sm" onClick={openNewAsset}>
                  <Plus className="w-3.5 h-3.5" /> Register Lift Asset
                </Button>
              </>
            )}
          </>
        }
      />

      <Tabs
        tabs={[
          { id: 'assets', label: 'Lift Asset Register', count: filteredAssets.length },
          { id: 'customers', label: 'Customers & Sites', count: filteredCustomers.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* Filter Bar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset ID, customer, site, model, serial..."
              className="pl-9"
            />
          </div>
          {tab === 'assets' && (
            <>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-auto min-w-[150px]"
                aria-label="Filter by status"
              >
                <option value="ALL">All Statuses</option>
                {LIFT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-auto min-w-[150px]"
                aria-label="Filter by lift type"
              >
                <option value="ALL">All Lift Types</option>
                {LIFT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600"
                />
                Archived only
              </label>
            </>
          )}
        </div>
      </Card>

      {tab === 'assets' ? (
        <Card className="overflow-hidden">
          {filteredAssets.length === 0 ? (
            <EmptyState
              title="No lift assets match your filters"
              description="Try clearing search filters or register a new lift asset."
              action={
                can('assets', 'create') && (
                  <Button variant="primary" size="sm" onClick={openNewAsset}>
                    <Plus className="w-3.5 h-3.5" /> Register Lift Asset
                  </Button>
                )
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Asset ID / Ref</th>
                    <th className="py-3 px-4">Customer & Site</th>
                    <th className="py-3 px-4">Type & Model</th>
                    <th className="py-3 px-4">Floors</th>
                    <th className="py-3 px-4">Install / Warranty</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredAssets.map((a) => {
                    const cust = getCustomer(a.customerId);
                    const site = getSite(a.siteId);
                    return (
                      <tr
                        key={a.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <button
                            onClick={() => setDetailAsset(a)}
                            className="font-bold text-[#0B1628] dark:text-amber-400 hover:underline text-left cursor-pointer"
                          >
                            {a.assetId}
                          </button>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {a.refCode} • {getBranch(a.branchId)?.code}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {cust?.name ?? '—'}
                          </div>
                          <div className="text-xs text-slate-500">{site?.name ?? '—'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {a.liftTypeLabel}
                          </div>
                          <div className="text-xs text-slate-500">{a.model}</div>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                          G+{Math.max(0, a.floorCount - 1)} ({a.floorCount})
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          <div className="text-slate-700 dark:text-slate-300">
                            Inst: {formatDate(a.installationDate, db.settings.dateFormat)}
                          </div>
                          <div className="text-slate-500">
                            Warr: {formatDate(a.warrantyEnd, db.settings.dateFormat)}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setDetailAsset(a)} title="View timeline">
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                            {can('assets', 'edit') && (
                              <Button variant="ghost" size="sm" onClick={() => openEditAsset(a)} title="Edit asset">
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            {can('assets', 'archive') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => archiveAsset(a.id, !a.archived)}
                                title={a.archived ? 'Restore' : 'Archive'}
                              >
                                {a.archived ? (
                                  <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Archive className="w-3.5 h-3.5 text-slate-400" />
                                )}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCustomers.map((c) => {
            const custSites = db.sites.filter((s) => s.customerId === c.id);
            const custAssets = db.assets.filter((a) => a.customerId === c.id && !a.archived);
            return (
              <Card key={c.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</h3>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                        {c.customerType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.refCode} • {getBranch(c.branchId)?.name} • {c.contactAlias}
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                    {custAssets.length} lift(s)
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2">
                  <div>{c.billingAddress}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {c.phonePlaceholder} • {c.gstinPlaceholder}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Linked Sites ({custSites.length})
                  </div>
                  {custSites.map((s) => {
                    const siteLiftCount = custAssets.filter((a) => a.siteId === s.id).length;
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-900/60"
                      >
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">{s.name}</div>
                          <div className="text-[11px] text-slate-500">{s.locationLabel}</div>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          {siteLiftCount} asset(s)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Asset Detail Timeline SlideOver */}
      <SlideOver
        open={!!liveDetailAsset}
        onClose={() => setDetailAsset(null)}
        title={liveDetailAsset?.assetId ?? ''}
        subtitle={
          liveDetailAsset
            ? `${getCustomer(liveDetailAsset.customerId)?.name ?? ''} • ${getSite(liveDetailAsset.siteId)?.name ?? ''}`
            : ''
        }
        headerActions={
          liveDetailAsset && can('assets', 'edit') ? (
            <Button size="sm" variant="secondary" onClick={() => openEditAsset(liveDetailAsset)}>
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </Button>
          ) : null
        }
      >
        {liveDetailAsset && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: 'Status', val: <StatusBadge status={liveDetailAsset.status} /> },
                { label: 'Lift Type', val: liveDetailAsset.liftTypeLabel },
                { label: 'Model', val: liveDetailAsset.model },
                { label: 'Serial Placeholder', val: liveDetailAsset.serialPlaceholder },
                { label: 'Floors', val: `${liveDetailAsset.floorCount} stops` },
                { label: 'Warranty End', val: formatDate(liveDetailAsset.warrantyEnd, db.settings.dateFormat) },
              ].map((item) => (
                <div key={item.label} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    {item.label}
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {item.val}
                  </div>
                </div>
              ))}
            </div>

            {liveDetailAsset.siteNotes && (
              <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200/70 dark:border-amber-800/50 text-xs text-slate-700 dark:text-slate-300">
                <strong className="text-amber-800 dark:text-amber-300">Site Note:</strong>{' '}
                {liveDetailAsset.siteNotes}
              </div>
            )}

            {/* Asset Timeline */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" /> Linked Lifecycle Timeline
              </h3>
              <div className="border-l-2 border-slate-200 dark:border-slate-700 pl-4 space-y-3">
                {assetProjects.map((p) => (
                  <div key={p.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-white dark:ring-[#0F1C30]" />
                    <div className="flex items-center gap-2 text-xs">
                      <HardHat className="w-3.5 h-3.5 text-indigo-500" />
                      <span className="font-bold text-slate-900 dark:text-white">{p.refCode}</span>
                      <StatusBadge status={p.stage} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Quote {p.approvedQuoteRef} • Completion {p.documentedCompletionPct}% • {formatDate(p.plannedEndDate)}
                    </p>
                  </div>
                ))}
                {assetAmcs.map((c) => (
                  <div key={c.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-white dark:ring-[#0F1C30]" />
                    <div className="flex items-center gap-2 text-xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="font-bold text-slate-900 dark:text-white">{c.refCode}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {c.contractType} • {formatDate(c.startDate)} → {formatDate(c.endDate)} • v{c.version}
                    </p>
                  </div>
                ))}
                {assetVisits.slice(0, 5).map((v) => (
                  <div key={v.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-sky-500 ring-4 ring-white dark:ring-[#0F1C30]" />
                    <div className="flex items-center gap-2 text-xs">
                      <CalendarClock className="w-3.5 h-3.5 text-sky-500" />
                      <span className="font-bold text-slate-900 dark:text-white">{v.refCode}</span>
                      <StatusBadge status={v.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatDate(v.scheduledDate)} • {v.scheduledSlot}
                    </p>
                  </div>
                ))}
                {assetTickets.map((t) => (
                  <div key={t.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-white dark:ring-[#0F1C30]" />
                    <div className="flex items-center gap-2 text-xs">
                      <AlertOctagon className="w-3.5 h-3.5 text-rose-500" />
                      <span className="font-bold text-slate-900 dark:text-white">{t.refCode}</span>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t.reportedIssue}</p>
                  </div>
                ))}
                {assetProjects.length + assetAmcs.length + assetVisits.length + assetTickets.length === 0 && (
                  <p className="text-xs text-slate-400">No linked projects, AMCs, visits, or tickets yet.</p>
                )}
              </div>
            </div>

            {/* Document Metadata */}
            <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-500" /> Document Metadata (Administrative Demo Only)
              </h3>
              {liveDetailAsset.documents.length > 0 && (
                <div className="space-y-1.5">
                  {liveDetailAsset.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{doc.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {doc.category} • Ref {doc.referenceCode} • {doc.note}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                        {formatDate(doc.uploadedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {can('assets', 'edit') && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!docForm.title.trim()) return;
                    addAssetDocument(liveDetailAsset.id, docForm);
                    setDocForm({ title: '', category: 'Handover Record', referenceCode: '', note: '' });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700"
                >
                  <Input
                    placeholder="Document title"
                    value={docForm.title}
                    onChange={(e) => setDocForm((d) => ({ ...d, title: e.target.value }))}
                  />
                  <Input
                    placeholder="Reference code (e.g. HO-26-01)"
                    value={docForm.referenceCode}
                    onChange={(e) => setDocForm((d) => ({ ...d, referenceCode: e.target.value }))}
                  />
                  <Input
                    placeholder="Administrative note (no safety clearance)"
                    value={docForm.note}
                    onChange={(e) => setDocForm((d) => ({ ...d, note: e.target.value }))}
                    className="sm:col-span-2"
                  />
                  <div className="sm:col-span-2 flex justify-end">
                    <Button type="submit" size="sm" variant="secondary">
                      + Add Metadata Entry
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {/* Asset Create/Edit Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAsset ? `Edit ${editingAsset.assetId}` : 'Register New Lift Asset'}
        subtitle="Administrative register only — no physical control or safety certification."
      >
        <form onSubmit={handleSaveAsset} className="space-y-4">
          {assetError && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {assetError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Branch" required>
              <Select
                value={assetForm.branchId}
                onChange={(e) => setAssetForm((f) => ({ ...f, branchId: e.target.value }))}
              >
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Asset ID (Unique)" required>
              <Input
                value={assetForm.assetId}
                onChange={(e) => setAssetForm((f) => ({ ...f, assetId: e.target.value }))}
                placeholder="e.g. LIFT-CHN-008"
                disabled={!!editingAsset}
              />
            </FormField>
            <FormField label="Customer" required>
              <Select
                value={assetForm.customerId}
                onChange={(e) => {
                  const cid = e.target.value;
                  const firstSite = db.sites.find((s) => s.customerId === cid);
                  setAssetForm((f) => ({ ...f, customerId: cid, siteId: firstSite?.id ?? '' }));
                }}
              >
                {db.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Linked Site" required>
              <Select
                value={assetForm.siteId}
                onChange={(e) => setAssetForm((f) => ({ ...f, siteId: e.target.value }))}
              >
                <option value="">Select site...</option>
                {availableSitesForAsset.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Lift Type Label" required>
              <Select
                value={assetForm.liftTypeLabel}
                onChange={(e) =>
                  setAssetForm((f) => ({ ...f, liftTypeLabel: e.target.value as LiftAsset['liftTypeLabel'] }))
                }
              >
                {LIFT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Model" required>
              <Select
                value={assetForm.model}
                onChange={(e) => setAssetForm((f) => ({ ...f, model: e.target.value }))}
              >
                {db.settings.liftModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Serial Placeholder" required>
              <Input
                value={assetForm.serialPlaceholder}
                onChange={(e) => setAssetForm((f) => ({ ...f, serialPlaceholder: e.target.value }))}
                placeholder="SER-DEMO-XXXX"
              />
            </FormField>
            <FormField label="Floor Count (Stops)" required>
              <Input
                type="number"
                min={1}
                max={120}
                value={assetForm.floorCount}
                onChange={(e) => setAssetForm((f) => ({ ...f, floorCount: Number(e.target.value) }))}
              />
            </FormField>
            <FormField label="Installation Date" required>
              <Input
                type="date"
                value={assetForm.installationDate}
                onChange={(e) => setAssetForm((f) => ({ ...f, installationDate: e.target.value }))}
              />
            </FormField>
            <FormField label="Warranty End Date">
              <Input
                type="date"
                value={assetForm.warrantyEnd}
                onChange={(e) => setAssetForm((f) => ({ ...f, warrantyEnd: e.target.value }))}
              />
            </FormField>
            <FormField label="Administrative Status" required>
              <Select
                value={assetForm.status}
                onChange={(e) => setAssetForm((f) => ({ ...f, status: e.target.value as LiftStatus }))}
              >
                {LIFT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Site Notes">
            <Textarea
              rows={2}
              value={assetForm.siteNotes}
              onChange={(e) => setAssetForm((f) => ({ ...f, siteNotes: e.target.value }))}
              placeholder="Administrative access or scheduling notes..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingAsset ? 'Save Changes' : 'Register Asset'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Modal */}
      <Modal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} title="Register Customer">
        <form onSubmit={handleSaveCustomer} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Customer Name" required>
              <Input
                value={custForm.name}
                onChange={(e) => setCustForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Kongu Plaza Holdings"
              />
            </FormField>
            <FormField label="Customer Type">
              <Select
                value={custForm.customerType}
                onChange={(e) =>
                  setCustForm((f) => ({ ...f, customerType: e.target.value as typeof f.customerType }))
                }
              >
                {['Commercial', 'Residential', 'Hospital', 'Industrial', 'Retail'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Branch">
              <Select
                value={custForm.branchId}
                onChange={(e) => setCustForm((f) => ({ ...f, branchId: e.target.value }))}
              >
                {db.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Contact Alias">
              <Input
                value={custForm.contactAlias}
                onChange={(e) => setCustForm((f) => ({ ...f, contactAlias: e.target.value }))}
                placeholder="Mr. / Ms. (Demo Alias)"
              />
            </FormField>
            <FormField label="Phone Placeholder">
              <Input
                value={custForm.phonePlaceholder}
                onChange={(e) => setCustForm((f) => ({ ...f, phonePlaceholder: e.target.value }))}
                placeholder="+91 90000 00000"
              />
            </FormField>
            <FormField label="GSTIN Placeholder">
              <Input
                value={custForm.gstinPlaceholder}
                onChange={(e) => setCustForm((f) => ({ ...f, gstinPlaceholder: e.target.value }))}
              />
            </FormField>
          </div>
          <FormField label="Billing Address">
            <Textarea
              rows={2}
              value={custForm.billingAddress}
              onChange={(e) => setCustForm((f) => ({ ...f, billingAddress: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCustomerModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Customer</Button>
          </div>
        </form>
      </Modal>

      {/* Site Modal */}
      <Modal open={siteModalOpen} onClose={() => setSiteModalOpen(false)} title="Add Customer Site">
        <form onSubmit={handleSaveSite} className="space-y-3.5">
          <FormField label="Customer" required>
            <Select
              value={siteForm.customerId}
              onChange={(e) => {
                const c = db.customers.find((x) => x.id === e.target.value);
                setSiteForm((f) => ({ ...f, customerId: e.target.value, branchId: c?.branchId ?? f.branchId }));
              }}
            >
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Site Name" required>
              <Input
                value={siteForm.name}
                onChange={(e) => setSiteForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Tower C — Lobby"
              />
            </FormField>
            <FormField label="Location Label">
              <Input
                value={siteForm.locationLabel}
                onChange={(e) => setSiteForm((f) => ({ ...f, locationLabel: e.target.value }))}
                placeholder="Area, City"
              />
            </FormField>
          </div>
          <FormField label="Site Coordinator">
            <Input
              value={siteForm.siteCoordinator}
              onChange={(e) => setSiteForm((f) => ({ ...f, siteCoordinator: e.target.value }))}
            />
          </FormField>
          <FormField label="Access Notes">
            <Textarea
              rows={2}
              value={siteForm.accessNotes}
              onChange={(e) => setSiteForm((f) => ({ ...f, accessNotes: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSiteModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Site</Button>
          </div>
        </form>
      </Modal>

      {/* CSV/Excel Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Lift Assets (CSV / XLSX)"
        subtitle="Upload columns: AssetID, Model, SerialPlaceholder, Floors. Preview before importing."
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileImport}
            className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold hover:file:bg-slate-200 cursor-pointer"
          />
          {importError && <p className="text-xs text-rose-600 font-medium">{importError}</p>}
          {importPreview.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Previewing {importPreview.length} row(s):</p>
              <div className="max-h-56 overflow-auto border border-slate-200 dark:border-slate-700 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900">
                    <tr>
                      {Object.keys(importPreview[0]).slice(0, 5).map((k) => (
                        <th key={k} className="py-1.5 px-2 text-left">{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {importPreview.map((row, idx) => (
                      <tr key={idx}>
                        {Object.keys(importPreview[0]).slice(0, 5).map((k) => (
                          <td key={k} className="py-1.5 px-2">{row[k]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setImportPreview([])}>Clear</Button>
                <Button variant="primary" onClick={confirmImport}>Confirm Import</Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
