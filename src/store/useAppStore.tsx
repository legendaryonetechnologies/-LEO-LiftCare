import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import {
  AmcContract,
  AppDatabase,
  AppSettings,
  AssetDocumentMeta,
  AuditLogEntry,
  Branch,
  BreakdownTicket,
  CommunicationDraft,
  Customer,
  InstallationProject,
  Invoice,
  InvoiceLineItem,
  LiftAsset,
  ModuleKey,
  PaymentEntry,
  PermissionAction,
  RoleKey,
  ServiceVisit,
  Site,
  SparePart,
  StockMovement,
  TechnicianProfile,
  ToastItem,
} from '../types/domain';
import {
  hasPermission,
  SESSION_BRANCH_KEY,
  SESSION_ROLE_KEY,
} from '../config/constants';
import { createSeedDatabase } from '../data/seed';
import { localStorageAdapter } from '../repositories/localStorageAdapter';
import { nextRefCode, uid } from '../utils/id';
import {
  computeInvoiceTotals,
  computeLineItem,
  deriveAmcStatus,
  recalcInvoicePaymentState,
} from '../utils/calculations';
import { round2, todayIso } from '../utils/format';

interface AppContextValue {
  db: AppDatabase;
  role: RoleKey;
  setRole: (role: RoleKey) => void;
  can: (module: ModuleKey, action?: PermissionAction) => boolean;
  branchId: string | 'ALL';
  setBranchId: (id: string | 'ALL') => void;
  inBranch: (entityBranchId: string) => boolean;
  toasts: ToastItem[];
  notify: (type: ToastItem['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;

  // Helpers
  getCustomer: (id?: string) => Customer | undefined;
  getSite: (id?: string) => Site | undefined;
  getAsset: (id?: string) => LiftAsset | undefined;
  getBranch: (id?: string) => Branch | undefined;
  getTechnician: (id?: string) => TechnicianProfile | undefined;

  // Customers & Sites
  addCustomer: (data: Omit<Customer, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  archiveCustomer: (id: string, archived: boolean) => void;
  addSite: (data: Omit<Site, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => Site;
  updateSite: (id: string, patch: Partial<Site>) => void;

  // Assets
  addAsset: (data: Omit<LiftAsset, 'id' | 'refCode' | 'archived' | 'documents' | 'createdAt' | 'updatedAt'>) => LiftAsset | null;
  updateAsset: (id: string, patch: Partial<LiftAsset>) => void;
  archiveAsset: (id: string, archived: boolean) => void;
  addAssetDocument: (assetId: string, doc: Omit<AssetDocumentMeta, 'id' | 'uploadedAt'>) => void;

  // Projects
  addProject: (data: Omit<InstallationProject, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => InstallationProject;
  updateProject: (id: string, patch: Partial<InstallationProject>, auditSummary?: string) => void;
  completeProjectHandover: (id: string) => void;
  archiveProject: (id: string, archived: boolean) => void;

  // AMC
  addAmc: (data: Omit<AmcContract, 'id' | 'refCode' | 'version' | 'versionHistory' | 'archived' | 'createdAt' | 'updatedAt'>) => AmcContract;
  updateAmc: (id: string, patch: Partial<AmcContract>, note?: string) => void;
  renewAmc: (id: string, newStart: string, newEnd: string, newFee: number, note: string) => AmcContract | null;
  generateVisitsForAmc: (amcId: string, technicianId: string, defaultSlot: string) => number;
  archiveAmc: (id: string, archived: boolean) => void;

  // Service Visits
  addVisit: (data: Omit<ServiceVisit, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => ServiceVisit;
  updateVisit: (id: string, patch: Partial<ServiceVisit>, auditSummary?: string) => void;
  archiveVisit: (id: string, archived: boolean) => void;

  // Breakdown Tickets
  addTicket: (data: Omit<BreakdownTicket, 'id' | 'refCode' | 'partsIssued' | 'archived' | 'createdAt' | 'updatedAt'>) => BreakdownTicket;
  updateTicket: (id: string, patch: Partial<BreakdownTicket>, auditSummary?: string) => void;
  issuePartToTicket: (ticketId: string, partId: string, qty: number, note?: string) => boolean;
  archiveTicket: (id: string, archived: boolean) => void;

  // Parts & Stock
  addPart: (data: Omit<SparePart, 'id' | 'active' | 'updatedAt'>) => SparePart;
  updatePart: (id: string, patch: Partial<SparePart>) => void;
  recordStockMovement: (params: {
    partId: string;
    movementType: StockMovement['movementType'];
    qty: number;
    linkedJobType?: StockMovement['linkedJobType'];
    linkedJobId?: string;
    linkedJobRef?: string;
    note: string;
  }) => boolean;

  // Invoices & Payments
  createInvoice: (params: {
    branchId: string;
    customerId: string;
    siteId?: string;
    assetId?: string;
    linkedEntityType?: Invoice['linkedEntityType'];
    linkedEntityId?: string;
    linkedEntityRef?: string;
    issueDate: string;
    dueDate: string;
    lineItems: Omit<InvoiceLineItem, 'lineSubtotal' | 'lineTax' | 'lineTotal'>[];
    depositApplied?: number;
    extraCharges?: number;
    notes?: string;
    postImmediately?: boolean;
  }) => Invoice;
  postInvoice: (id: string) => void;
  voidInvoice: (id: string, reason: string) => void;
  recordPayment: (params: {
    invoiceId: string;
    amount: number;
    date: string;
    method: PaymentEntry['method'];
    referenceNote: string;
    isDeposit?: boolean;
  }) => boolean;
  reversePayment: (paymentId: string, reason: string) => void;

  // Communications
  addCommunication: (data: Omit<CommunicationDraft, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>) => CommunicationDraft;
  updateCommunication: (id: string, patch: Partial<CommunicationDraft>) => void;

  // Settings & System
  updateSettings: (patch: Partial<AppSettings>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  updateBranch: (id: string, patch: Partial<Branch>) => void;
  addTechnician: (tech: Omit<TechnicianProfile, 'id'>) => void;
  updateTechnician: (id: string, patch: Partial<TechnicianProfile>) => void;
  restoreBackup: (raw: unknown) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function appendAudit(
  db: AppDatabase,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): AuditLogEntry[] {
  const newEntry: AuditLogEntry = {
    id: uid('aud'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  return [newEntry, ...db.auditLog].slice(0, 250);
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => {
    const loaded = localStorageAdapter.load();
    if (loaded) return loaded;
    const seeded = createSeedDatabase();
    localStorageAdapter.save(seeded);
    return seeded;
  });

  const [role, setRoleState] = useState<RoleKey>(() => {
    const saved = window.localStorage.getItem(SESSION_ROLE_KEY) as RoleKey | null;
    return saved || 'super_admin';
  });

  const [branchId, setBranchIdState] = useState<string | 'ALL'>(() => {
    return window.localStorage.getItem(SESSION_BRANCH_KEY) || 'ALL';
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Persist DB on change
  useEffect(() => {
    localStorageAdapter.save(db);
  }, [db]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.settings.theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = uid('tst');
      setToasts((prev) => [...prev.slice(-4), { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const setRole = useCallback(
    (newRole: RoleKey) => {
      setRoleState(newRole);
      window.localStorage.setItem(SESSION_ROLE_KEY, newRole);
      notify('info', 'Demo role switched', `Now viewing as ${newRole.replace(/_/g, ' ')} (demo only).`);
    },
    [notify]
  );

  const setBranchId = useCallback((id: string | 'ALL') => {
    setBranchIdState(id);
    window.localStorage.setItem(SESSION_BRANCH_KEY, id);
  }, []);

  const can = useCallback(
    (module: ModuleKey, action: PermissionAction = 'view') => hasPermission(role, module, action),
    [role]
  );

  const inBranch = useCallback(
    (entityBranchId: string) => branchId === 'ALL' || entityBranchId === branchId,
    [branchId]
  );

  const getCustomer = useCallback((id?: string) => db.customers.find((c) => c.id === id), [db.customers]);
  const getSite = useCallback((id?: string) => db.sites.find((s) => s.id === id), [db.sites]);
  const getAsset = useCallback((id?: string) => db.assets.find((a) => a.id === id), [db.assets]);
  const getBranch = useCallback((id?: string) => db.branches.find((b) => b.id === id), [db.branches]);
  const getTechnician = useCallback((id?: string) => db.technicians.find((t) => t.id === id), [db.technicians]);

  // Customers & Sites
  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: Customer = {
        ...data,
        id: uid('cust'),
        refCode: nextRefCode('CUST', db.customers.map((c) => c.refCode)),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        customers: [record, ...prev.customers],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'assets',
          action: 'Create Customer',
          entityRef: record.refCode,
          summary: `Registered customer "${record.name}".`,
        }),
      }));
      notify('success', 'Customer created', `${record.name} (${record.refCode})`);
      return record;
    },
    [db.customers, role, notify]
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>) => {
      setDb((prev) => {
        const target = prev.customers.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'assets',
            action: 'Update Customer',
            entityRef: target.refCode,
            summary: `Updated customer "${patch.name ?? target.name}".`,
          }),
        };
      });
      notify('success', 'Customer updated');
    },
    [role, notify]
  );

  const archiveCustomer = useCallback(
    (id: string, archived: boolean) => {
      const hasActiveAssets = db.assets.some((a) => a.customerId === id && !a.archived);
      if (archived && hasActiveAssets) {
        notify('error', 'Cannot archive customer', 'Archive linked active lift assets first.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === id ? { ...c, archived, updatedAt: new Date().toISOString() } : c
        ),
      }));
      notify('info', archived ? 'Customer archived' : 'Customer restored');
    },
    [db.assets, notify]
  );

  const addSite = useCallback(
    (data: Omit<Site, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: Site = {
        ...data,
        id: uid('site'),
        refCode: nextRefCode('SITE', db.sites.map((s) => s.refCode)),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        sites: [record, ...prev.sites],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'assets',
          action: 'Create Site',
          entityRef: record.refCode,
          summary: `Added site "${record.name}".`,
        }),
      }));
      notify('success', 'Site added', record.name);
      return record;
    },
    [db.sites, role, notify]
  );

  const updateSite = useCallback(
    (id: string, patch: Partial<Site>) => {
      setDb((prev) => ({
        ...prev,
        sites: prev.sites.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
        ),
      }));
      notify('success', 'Site updated');
    },
    [notify]
  );

  // Assets
  const addAsset = useCallback(
    (data: Omit<LiftAsset, 'id' | 'refCode' | 'archived' | 'documents' | 'createdAt' | 'updatedAt'>) => {
      if (db.assets.some((a) => a.assetId.toLowerCase() === data.assetId.trim().toLowerCase())) {
        notify('error', 'Duplicate Asset ID', `Asset ID "${data.assetId}" already exists.`);
        return null;
      }
      const now = new Date().toISOString();
      const record: LiftAsset = {
        ...data,
        assetId: data.assetId.trim().toUpperCase(),
        id: uid('ast'),
        refCode: nextRefCode(db.settings.refPrefixes.asset, db.assets.map((a) => a.refCode)),
        documents: [],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        assets: [record, ...prev.assets],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'assets',
          action: 'Create Asset',
          entityRef: record.assetId,
          summary: `Registered lift asset ${record.assetId} (${record.model}).`,
        }),
      }));
      notify('success', 'Lift asset registered', record.assetId);
      return record;
    },
    [db.assets, db.settings.refPrefixes.asset, role, notify]
  );

  const updateAsset = useCallback(
    (id: string, patch: Partial<LiftAsset>) => {
      setDb((prev) => {
        const target = prev.assets.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          assets: prev.assets.map((a) =>
            a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'assets',
            action: 'Update Asset',
            entityRef: target.assetId,
            summary: `Updated lift asset ${target.assetId}.`,
          }),
        };
      });
      notify('success', 'Asset updated');
    },
    [role, notify]
  );

  const archiveAsset = useCallback(
    (id: string, archived: boolean) => {
      setDb((prev) => {
        const target = prev.assets.find((a) => a.id === id);
        if (!target) return prev;
        return {
          ...prev,
          assets: prev.assets.map((a) =>
            a.id === id ? { ...a, archived, updatedAt: new Date().toISOString() } : a
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'assets',
            action: archived ? 'Archive Asset' : 'Restore Asset',
            entityRef: target.assetId,
            summary: `${archived ? 'Archived' : 'Restored'} lift asset ${target.assetId}.`,
          }),
        };
      });
      notify('info', archived ? 'Asset archived' : 'Asset restored');
    },
    [role, notify]
  );

  const addAssetDocument = useCallback(
    (assetId: string, doc: Omit<AssetDocumentMeta, 'id' | 'uploadedAt'>) => {
      const meta: AssetDocumentMeta = {
        ...doc,
        id: uid('doc'),
        uploadedAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const target = prev.assets.find((a) => a.id === assetId);
        if (!target) return prev;
        return {
          ...prev,
          assets: prev.assets.map((a) =>
            a.id === assetId ? { ...a, documents: [meta, ...a.documents], updatedAt: meta.uploadedAt } : a
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'assets',
            action: 'Add Document Metadata',
            entityRef: target.assetId,
            summary: `Attached metadata "${doc.title}" (${doc.referenceCode}).`,
          }),
        };
      });
      notify('success', 'Document metadata added');
    },
    [role, notify]
  );

  // Projects
  const addProject = useCallback(
    (data: Omit<InstallationProject, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: InstallationProject = {
        ...data,
        id: uid('prj'),
        refCode: nextRefCode(db.settings.refPrefixes.project, db.projects.map((p) => p.refCode)),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        projects: [record, ...prev.projects],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'projects',
          action: 'Create Project',
          entityRef: record.refCode,
          summary: `Created installation project ${record.refCode} (Quote ${record.approvedQuoteRef}).`,
        }),
      }));
      notify('success', 'Project created', record.refCode);
      return record;
    },
    [db.projects, db.settings.refPrefixes.project, role, notify]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<InstallationProject>, auditSummary?: string) => {
      setDb((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        if (!target) return prev;
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'projects',
            action: 'Update Project',
            entityRef: target.refCode,
            summary: auditSummary || `Updated project ${target.refCode} (${patch.stage ?? target.stage}).`,
          }),
        };
      });
      notify('success', 'Project updated');
    },
    [role, notify]
  );

  const completeProjectHandover = useCallback(
    (id: string) => {
      const today = todayIso();
      setDb((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        if (!target) return prev;
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id
              ? {
                  ...p,
                  stage: 'Handed Over',
                  reviewStatus: 'Handover Accepted',
                  documentedCompletionPct: 100,
                  handoverDate: today,
                  updatedAt: new Date().toISOString(),
                }
              : p
          ),
          assets: prev.assets.map((a) =>
            a.id === target.assetId
              ? { ...a, status: 'Active', installationDate: today, updatedAt: new Date().toISOString() }
              : a
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'projects',
            action: 'Document Handover',
            entityRef: target.refCode,
            summary: `Completed administrative handover for ${target.refCode}; asset set to Active.`,
          }),
        };
      });
      notify('success', 'Handover documented', 'Linked lift asset status updated to Active.');
    },
    [role, notify]
  );

  const archiveProject = useCallback(
    (id: string, archived: boolean) => {
      setDb((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, archived, updatedAt: new Date().toISOString() } : p
        ),
      }));
      notify('info', archived ? 'Project archived' : 'Project restored');
    },
    [notify]
  );

  // AMC
  const addAmc = useCallback(
    (
      data: Omit<
        AmcContract,
        'id' | 'refCode' | 'version' | 'versionHistory' | 'archived' | 'createdAt' | 'updatedAt'
      >
    ) => {
      const now = new Date().toISOString();
      const record: AmcContract = {
        ...data,
        id: uid('amc'),
        refCode: nextRefCode(db.settings.refPrefixes.amc, db.amcs.map((c) => c.refCode)),
        version: 1,
        versionHistory: [
          {
            version: 1,
            changedAt: now,
            changedByRole: role,
            note: 'Initial contract recorded.',
            fee: data.fee,
            startDate: data.startDate,
            endDate: data.endDate,
            includedVisits: data.includedVisits,
          },
        ],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      record.status = deriveAmcStatus(record, db.settings.amcExpiryWarningDays);
      setDb((prev) => ({
        ...prev,
        amcs: [record, ...prev.amcs],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'amc',
          action: 'Activate AMC',
          entityRef: record.refCode,
          summary: `Created ${record.contractType} contract ${record.refCode}.`,
        }),
      }));
      notify('success', 'AMC contract saved', record.refCode);
      return record;
    },
    [db.amcs, db.settings.refPrefixes.amc, db.settings.amcExpiryWarningDays, role, notify]
  );

  const updateAmc = useCallback(
    (id: string, patch: Partial<AmcContract>, note?: string) => {
      setDb((prev) => {
        const target = prev.amcs.find((c) => c.id === id);
        if (!target) return prev;
        const now = new Date().toISOString();
        const nextVersion = note ? target.version + 1 : target.version;
        const merged: AmcContract = {
          ...target,
          ...patch,
          version: nextVersion,
          updatedAt: now,
        };
        if (note) {
          merged.versionHistory = [
            {
              version: nextVersion,
              changedAt: now,
              changedByRole: role,
              note,
              fee: merged.fee,
              startDate: merged.startDate,
              endDate: merged.endDate,
              includedVisits: merged.includedVisits,
            },
            ...target.versionHistory,
          ];
        }
        return {
          ...prev,
          amcs: prev.amcs.map((c) => (c.id === id ? merged : c)),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'amc',
            action: 'Update AMC',
            entityRef: target.refCode,
            summary: note || `Updated AMC ${target.refCode}.`,
          }),
        };
      });
      notify('success', 'AMC contract updated');
    },
    [role, notify]
  );

  const renewAmc = useCallback(
    (id: string, newStart: string, newEnd: string, newFee: number, note: string) => {
      const old = db.amcs.find((c) => c.id === id);
      if (!old) return null;
      const now = new Date().toISOString();
      const renewed: AmcContract = {
        ...old,
        id: uid('amc'),
        refCode: nextRefCode(db.settings.refPrefixes.amc, db.amcs.map((c) => c.refCode)),
        startDate: newStart,
        endDate: newEnd,
        renewalDate: newEnd,
        fee: newFee,
        status: 'Active',
        version: old.version + 1,
        previousContractId: old.id,
        versionHistory: [
          {
            version: old.version + 1,
            changedAt: now,
            changedByRole: role,
            note: note || `Renewed from ${old.refCode}`,
            fee: newFee,
            startDate: newStart,
            endDate: newEnd,
            includedVisits: old.includedVisits,
          },
          ...old.versionHistory,
        ],
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        amcs: [
          renewed,
          ...prev.amcs.map((c) => (c.id === id ? { ...c, status: 'Renewed' as const, updatedAt: now } : c)),
        ],
        auditLog: appendAudit(prev, {
          branchId: renewed.branchId,
          role,
          module: 'amc',
          action: 'Renew AMC',
          entityRef: renewed.refCode,
          summary: `Renewed ${old.refCode} → ${renewed.refCode}.`,
        }),
      }));
      notify('success', 'AMC renewed', `${renewed.refCode} created and activated.`);
      return renewed;
    },
    [db.amcs, db.settings.refPrefixes.amc, role, notify]
  );

  const generateVisitsForAmc = useCallback(
    (amcId: string, technicianId: string, defaultSlot: string) => {
      const amc = db.amcs.find((c) => c.id === amcId);
      if (!amc) return 0;
      const count = Math.min(24, Math.max(1, amc.includedVisits));
      const interval = Math.max(7, amc.visitIntervalDays || 30);
      const existingRefs = db.visits.map((v) => v.refCode);
      const newVisits: ServiceVisit[] = [];
      const base = parseISO(amc.startDate);
      const now = new Date().toISOString();

      for (let i = 0; i < count; i++) {
        const scheduledDate = format(addDays(base, i * interval), 'yyyy-MM-dd');
        if (scheduledDate > amc.endDate) break;
        const refCode = nextRefCode(db.settings.refPrefixes.visit, [
          ...existingRefs,
          ...newVisits.map((v) => v.refCode),
        ]);
        newVisits.push({
          id: uid('vst'),
          refCode,
          branchId: amc.branchId,
          customerId: amc.customerId,
          siteId: amc.siteId,
          assetId: amc.assetId,
          contractId: amc.id,
          technicianId,
          scheduledDate,
          scheduledSlot: defaultSlot,
          checklistTemplate: db.settings.checklistTemplates[0] || 'Monthly Routine Administrative Log',
          checklist: [
            { id: uid('vc'), label: 'Site check-in logged', status: 'Pending' },
            { id: uid('vc'), label: 'Visual record completed', status: 'Pending' },
            { id: uid('vc'), label: 'Customer acknowledgment noted', status: 'Pending' },
          ],
          visitObservations: `Auto-generated from ${amc.refCode} (Visit ${i + 1} of ${count}).`,
          status: scheduledDate < todayIso() ? 'Overdue' : 'Scheduled',
          supervisorReview: 'Pending',
          archived: false,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (newVisits.length === 0) {
        notify('warning', 'No visits generated', 'Check contract start/end date interval.');
        return 0;
      }

      setDb((prev) => ({
        ...prev,
        visits: [...newVisits, ...prev.visits],
        auditLog: appendAudit(prev, {
          branchId: amc.branchId,
          role,
          module: 'visits',
          action: 'Generate Visits',
          entityRef: amc.refCode,
          summary: `Generated ${newVisits.length} planned visits from ${amc.refCode}.`,
        }),
      }));
      notify('success', 'Planned visits generated', `${newVisits.length} visits added to calendar.`);
      return newVisits.length;
    },
    [db.amcs, db.visits, db.settings.refPrefixes.visit, db.settings.checklistTemplates, role, notify]
  );

  const archiveAmc = useCallback(
    (id: string, archived: boolean) => {
      setDb((prev) => ({
        ...prev,
        amcs: prev.amcs.map((c) =>
          c.id === id ? { ...c, archived, updatedAt: new Date().toISOString() } : c
        ),
      }));
      notify('info', archived ? 'AMC archived' : 'AMC restored');
    },
    [notify]
  );

  // Visits
  const addVisit = useCallback(
    (data: Omit<ServiceVisit, 'id' | 'refCode' | 'archived' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: ServiceVisit = {
        ...data,
        id: uid('vst'),
        refCode: nextRefCode(db.settings.refPrefixes.visit, db.visits.map((v) => v.refCode)),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        visits: [record, ...prev.visits],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'visits',
          action: 'Schedule Visit',
          entityRef: record.refCode,
          summary: `Scheduled visit ${record.refCode} on ${record.scheduledDate} (${record.scheduledSlot}).`,
        }),
      }));
      notify('success', 'Service visit scheduled', record.refCode);
      return record;
    },
    [db.visits, db.settings.refPrefixes.visit, role, notify]
  );

  const updateVisit = useCallback(
    (id: string, patch: Partial<ServiceVisit>, auditSummary?: string) => {
      setDb((prev) => {
        const target = prev.visits.find((v) => v.id === id);
        if (!target) return prev;
        return {
          ...prev,
          visits: prev.visits.map((v) =>
            v.id === id ? { ...v, ...patch, updatedAt: new Date().toISOString() } : v
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'visits',
            action: 'Update Visit',
            entityRef: target.refCode,
            summary: auditSummary || `Updated visit ${target.refCode} (${patch.status ?? target.status}).`,
          }),
        };
      });
      notify('success', 'Service visit updated');
    },
    [role, notify]
  );

  const archiveVisit = useCallback(
    (id: string, archived: boolean) => {
      setDb((prev) => ({
        ...prev,
        visits: prev.visits.map((v) =>
          v.id === id ? { ...v, archived, updatedAt: new Date().toISOString() } : v
        ),
      }));
      notify('info', archived ? 'Visit archived' : 'Visit restored');
    },
    [notify]
  );

  // Tickets
  const addTicket = useCallback(
    (data: Omit<BreakdownTicket, 'id' | 'refCode' | 'partsIssued' | 'archived' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: BreakdownTicket = {
        ...data,
        id: uid('tkt'),
        refCode: nextRefCode(db.settings.refPrefixes.ticket, db.tickets.map((t) => t.refCode)),
        partsIssued: [],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        tickets: [record, ...prev.tickets],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'tickets',
          action: 'Log Ticket',
          entityRef: record.refCode,
          summary: `Logged breakdown ticket ${record.refCode}: ${record.reportedIssue}.`,
        }),
      }));
      notify('success', 'Ticket logged', record.refCode);
      return record;
    },
    [db.tickets, db.settings.refPrefixes.ticket, role, notify]
  );

  const updateTicket = useCallback(
    (id: string, patch: Partial<BreakdownTicket>, auditSummary?: string) => {
      setDb((prev) => {
        const target = prev.tickets.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          tickets: prev.tickets.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'tickets',
            action: 'Update Ticket',
            entityRef: target.refCode,
            summary: auditSummary || `Updated ticket ${target.refCode} → ${patch.status ?? target.status}.`,
          }),
        };
      });
      notify('success', 'Ticket updated');
    },
    [role, notify]
  );

  const issuePartToTicket = useCallback(
    (ticketId: string, partId: string, qty: number, note = '') => {
      const ticket = db.tickets.find((t) => t.id === ticketId);
      const part = db.parts.find((p) => p.id === partId);
      if (!ticket || !part) {
        notify('error', 'Invalid reference', 'Ticket or spare part not found.');
        return false;
      }
      if (qty <= 0 || !Number.isFinite(qty)) {
        notify('error', 'Invalid quantity', 'Enter a positive issue quantity.');
        return false;
      }
      if (part.stockQty < qty) {
        notify('error', 'Insufficient stock', `Only ${part.stockQty} ${part.unit} available for ${part.sku}.`);
        return false;
      }
      const now = new Date().toISOString();
      const mov: StockMovement = {
        id: uid('mov'),
        refCode: nextRefCode('MOV', db.stockMovements.map((m) => m.refCode)),
        branchId: ticket.branchId,
        partId: part.id,
        partSku: part.sku,
        partName: part.name,
        movementType: 'Issue',
        qty,
        unitRate: part.unitRate,
        linkedJobType: 'Ticket',
        linkedJobId: ticket.id,
        linkedJobRef: ticket.refCode,
        date: todayIso(),
        note: note || `Issued to ticket ${ticket.refCode}`,
        createdByRole: role,
        createdAt: now,
      };
      setDb((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === partId ? { ...p, stockQty: round2(p.stockQty - qty), updatedAt: now } : p
        ),
        stockMovements: [mov, ...prev.stockMovements],
        tickets: prev.tickets.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                partsIssued: [
                  ...t.partsIssued,
                  {
                    id: uid('tpi'),
                    movementId: mov.id,
                    partId: part.id,
                    partSku: part.sku,
                    partName: part.name,
                    qty,
                    unitPrice: part.unitRate,
                  },
                ],
                updatedAt: now,
              }
            : t
        ),
        auditLog: appendAudit(prev, {
          branchId: ticket.branchId,
          role,
          module: 'billing',
          action: 'Issue Part',
          entityRef: mov.refCode,
          summary: `Issued ${qty}× ${part.sku} to ${ticket.refCode}.`,
        }),
      }));
      notify('success', 'Part issued', `${qty}× ${part.sku} linked to ${ticket.refCode}.`);
      return true;
    },
    [db.tickets, db.parts, db.stockMovements, role, notify]
  );

  const archiveTicket = useCallback(
    (id: string, archived: boolean) => {
      setDb((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t
        ),
      }));
      notify('info', archived ? 'Ticket archived' : 'Ticket restored');
    },
    [notify]
  );

  // Parts & Stock
  const addPart = useCallback(
    (data: Omit<SparePart, 'id' | 'active' | 'updatedAt'>) => {
      const record: SparePart = {
        ...data,
        sku: data.sku.trim().toUpperCase(),
        id: uid('part'),
        active: true,
        updatedAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        parts: [record, ...prev.parts],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'billing',
          action: 'Add Part SKU',
          entityRef: record.sku,
          summary: `Added part ${record.sku} (${record.name}) with stock ${record.stockQty}.`,
        }),
      }));
      notify('success', 'Spare part added', record.sku);
      return record;
    },
    [role, notify]
  );

  const updatePart = useCallback(
    (id: string, patch: Partial<SparePart>) => {
      setDb((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
        ),
      }));
      notify('success', 'Part updated');
    },
    [notify]
  );

  const recordStockMovement = useCallback(
    (params: {
      partId: string;
      movementType: StockMovement['movementType'];
      qty: number;
      linkedJobType?: StockMovement['linkedJobType'];
      linkedJobId?: string;
      linkedJobRef?: string;
      note: string;
    }) => {
      const part = db.parts.find((p) => p.id === params.partId);
      if (!part) return false;
      if (params.qty <= 0) {
        notify('error', 'Invalid quantity', 'Quantity must be greater than 0.');
        return false;
      }
      const delta = params.movementType === 'Issue' ? -params.qty : params.qty;
      if (part.stockQty + delta < 0) {
        notify('error', 'Negative stock blocked', `Available stock is ${part.stockQty} ${part.unit}.`);
        return false;
      }
      const now = new Date().toISOString();
      const mov: StockMovement = {
        id: uid('mov'),
        refCode: nextRefCode('MOV', db.stockMovements.map((m) => m.refCode)),
        branchId: part.branchId,
        partId: part.id,
        partSku: part.sku,
        partName: part.name,
        movementType: params.movementType,
        qty: params.qty,
        unitRate: part.unitRate,
        linkedJobType: params.linkedJobType,
        linkedJobId: params.linkedJobId,
        linkedJobRef: params.linkedJobRef,
        date: todayIso(),
        note: params.note,
        createdByRole: role,
        createdAt: now,
      };
      setDb((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === part.id ? { ...p, stockQty: round2(p.stockQty + delta), updatedAt: now } : p
        ),
        stockMovements: [mov, ...prev.stockMovements],
        auditLog: appendAudit(prev, {
          branchId: part.branchId,
          role,
          module: 'billing',
          action: `Stock ${params.movementType}`,
          entityRef: mov.refCode,
          summary: `${params.movementType} ${params.qty}× ${part.sku}${params.linkedJobRef ? ` (${params.linkedJobRef})` : ''}.`,
        }),
      }));
      notify('success', `Stock ${params.movementType} recorded`, mov.refCode);
      return true;
    },
    [db.parts, db.stockMovements, role, notify]
  );

  // Invoices & Payments
  const createInvoice = useCallback(
    (params: {
      branchId: string;
      customerId: string;
      siteId?: string;
      assetId?: string;
      linkedEntityType?: Invoice['linkedEntityType'];
      linkedEntityId?: string;
      linkedEntityRef?: string;
      issueDate: string;
      dueDate: string;
      lineItems: Omit<InvoiceLineItem, 'lineSubtotal' | 'lineTax' | 'lineTotal'>[];
      depositApplied?: number;
      extraCharges?: number;
      notes?: string;
      postImmediately?: boolean;
    }) => {
      const computedItems = params.lineItems.map(computeLineItem);
      const totals = computeInvoiceTotals(
        computedItems,
        params.depositApplied ?? 0,
        params.extraCharges ?? 0
      );
      const now = new Date().toISOString();
      const inv: Invoice = {
        id: uid('inv'),
        refCode: nextRefCode(db.settings.refPrefixes.invoice, db.invoices.map((i) => i.refCode)),
        branchId: params.branchId,
        customerId: params.customerId,
        siteId: params.siteId,
        assetId: params.assetId,
        linkedEntityType: params.linkedEntityType,
        linkedEntityId: params.linkedEntityId,
        linkedEntityRef: params.linkedEntityRef,
        issueDate: params.issueDate,
        dueDate: params.dueDate,
        lineItems: computedItems,
        depositApplied: round2(params.depositApplied ?? 0),
        extraCharges: round2(params.extraCharges ?? 0),
        ...totals,
        taxLabel: db.settings.taxLabel,
        paidAmount: 0,
        balanceAmount: totals.grandTotal,
        status: params.postImmediately ? 'Posted' : 'Draft',
        notes: params.notes ?? '',
        gstinSnapshot: db.settings.gstinPlaceholder,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        invoices: [inv, ...prev.invoices],
        auditLog: appendAudit(prev, {
          branchId: inv.branchId,
          role,
          module: 'billing',
          action: 'Create Invoice',
          entityRef: inv.refCode,
          summary: `Created ${inv.status} invoice ${inv.refCode} for ₹${inv.grandTotal.toLocaleString('en-IN')}.`,
        }),
      }));
      notify('success', 'Invoice created', `${inv.refCode} (${inv.status})`);
      return inv;
    },
    [db.invoices, db.settings.refPrefixes.invoice, db.settings.taxLabel, db.settings.gstinPlaceholder, role, notify]
  );

  const postInvoice = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.invoices.find((i) => i.id === id);
        if (!target || target.status !== 'Draft') return prev;
        return {
          ...prev,
          invoices: prev.invoices.map((i) =>
            i.id === id ? { ...i, status: 'Posted', updatedAt: new Date().toISOString() } : i
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'billing',
            action: 'Post Invoice',
            entityRef: target.refCode,
            summary: `Posted invoice ${target.refCode}.`,
          }),
        };
      });
      notify('success', 'Invoice posted');
    },
    [role, notify]
  );

  const voidInvoice = useCallback(
    (id: string, reason: string) => {
      setDb((prev) => {
        const target = prev.invoices.find((i) => i.id === id);
        if (!target) return prev;
        return {
          ...prev,
          invoices: prev.invoices.map((i) =>
            i.id === id
              ? { ...i, status: 'Void', balanceAmount: 0, voidReason: reason, updatedAt: new Date().toISOString() }
              : i
          ),
          auditLog: appendAudit(prev, {
            branchId: target.branchId,
            role,
            module: 'billing',
            action: 'Void Invoice',
            entityRef: target.refCode,
            summary: `Voided invoice ${target.refCode}: ${reason}.`,
          }),
        };
      });
      notify('warning', 'Invoice voided', 'Reversible audit entry preserved.');
    },
    [role, notify]
  );

  const recordPayment = useCallback(
    (params: {
      invoiceId: string;
      amount: number;
      date: string;
      method: PaymentEntry['method'];
      referenceNote: string;
      isDeposit?: boolean;
    }) => {
      const inv = db.invoices.find((i) => i.id === params.invoiceId);
      if (!inv) return false;
      if (inv.status === 'Void' || inv.status === 'Draft') {
        notify('error', 'Cannot record payment', 'Post the invoice before recording payments.');
        return false;
      }
      const amt = round2(params.amount);
      if (amt <= 0) {
        notify('error', 'Invalid amount', 'Payment amount must be greater than zero.');
        return false;
      }
      if (amt > inv.balanceAmount + 0.01) {
        notify('error', 'Overpayment blocked', `Remaining balance is ₹${inv.balanceAmount.toLocaleString('en-IN')}.`);
        return false;
      }
      const now = new Date().toISOString();
      const pay: PaymentEntry = {
        id: uid('pay'),
        refCode: nextRefCode(db.settings.refPrefixes.payment, db.payments.map((p) => p.refCode)),
        branchId: inv.branchId,
        invoiceId: inv.id,
        invoiceRef: inv.refCode,
        customerId: inv.customerId,
        amount: amt,
        date: params.date,
        method: params.method,
        referenceNote: params.referenceNote,
        isDeposit: !!params.isDeposit,
        reversed: false,
        createdByRole: role,
        createdAt: now,
      };
      const newPaid = round2(inv.paidAmount + amt);
      const nextState = recalcInvoicePaymentState(inv, newPaid);
      setDb((prev) => ({
        ...prev,
        payments: [pay, ...prev.payments],
        invoices: prev.invoices.map((i) =>
          i.id === inv.id ? { ...i, ...nextState, updatedAt: now } : i
        ),
        auditLog: appendAudit(prev, {
          branchId: inv.branchId,
          role,
          module: 'billing',
          action: 'Record Payment',
          entityRef: pay.refCode,
          summary: `Recorded ₹${amt.toLocaleString('en-IN')} against ${inv.refCode} (${nextState.status}).`,
        }),
      }));
      notify('success', 'Payment recorded', `${pay.refCode} — ₹${amt.toLocaleString('en-IN')}`);
      return true;
    },
    [db.invoices, db.payments, db.settings.refPrefixes.payment, role, notify]
  );

  const reversePayment = useCallback(
    (paymentId: string, reason: string) => {
      setDb((prev) => {
        const pay = prev.payments.find((p) => p.id === paymentId);
        if (!pay || pay.reversed) return prev;
        const inv = prev.invoices.find((i) => i.id === pay.invoiceId);
        const now = new Date().toISOString();
        const updatedPayments = prev.payments.map((p) =>
          p.id === paymentId ? { ...p, reversed: true, reverseReason: reason } : p
        );
        const updatedInvoices = prev.invoices.map((i) => {
          if (!inv || i.id !== inv.id) return i;
          const totalPaid = updatedPayments
            .filter((p) => p.invoiceId === i.id && !p.reversed)
            .reduce((a, b) => a + b.amount, 0);
          return { ...i, ...recalcInvoicePaymentState(i, totalPaid), updatedAt: now };
        });
        return {
          ...prev,
          payments: updatedPayments,
          invoices: updatedInvoices,
          auditLog: appendAudit(prev, {
            branchId: pay.branchId,
            role,
            module: 'billing',
            action: 'Reverse Payment',
            entityRef: pay.refCode,
            summary: `Reversed ${pay.refCode} (₹${pay.amount.toLocaleString('en-IN')}): ${reason}.`,
          }),
        };
      });
      notify('warning', 'Payment reversed', 'Invoice balance recalculated.');
    },
    [role, notify]
  );

  // Communications
  const addCommunication = useCallback(
    (data: Omit<CommunicationDraft, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: CommunicationDraft = {
        ...data,
        id: uid('com'),
        refCode: nextRefCode('MSG', db.communications.map((c) => c.refCode)),
        createdAt: now,
        updatedAt: now,
      };
      setDb((prev) => ({
        ...prev,
        communications: [record, ...prev.communications],
        auditLog: appendAudit(prev, {
          branchId: record.branchId,
          role,
          module: 'communications',
          action: 'Create Draft',
          entityRef: record.refCode,
          summary: `Created ${record.channel} draft (${record.eventType}) for ${record.recipientAlias}.`,
        }),
      }));
      notify('success', 'Communication draft saved', record.refCode);
      return record;
    },
    [db.communications, role, notify]
  );

  const updateCommunication = useCallback(
    (id: string, patch: Partial<CommunicationDraft>) => {
      setDb((prev) => ({
        ...prev,
        communications: prev.communications.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
        ),
      }));
      notify('success', patch.status === 'Simulated Sent' ? 'Marked simulated sent (no external delivery)' : 'Draft updated');
    },
    [notify]
  );

  // Settings
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setDb((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLog: appendAudit(prev, {
          branchId: branchId === 'ALL' ? prev.branches[0]?.id ?? 'br_chn' : branchId,
          role,
          module: 'settings',
          action: 'Update Settings',
          entityRef: 'SETTINGS',
          summary: `Updated workspace settings (${Object.keys(patch).join(', ')}).`,
        }),
      }));
      notify('success', 'Settings saved');
    },
    [branchId, role, notify]
  );

  const addBranch = useCallback(
    (branch: Omit<Branch, 'id'>) => {
      const record: Branch = { ...branch, id: uid('br') };
      setDb((prev) => ({
        ...prev,
        branches: [...prev.branches, record],
      }));
      notify('success', 'Branch added', record.name);
    },
    [notify]
  );

  const updateBranch = useCallback(
    (id: string, patch: Partial<Branch>) => {
      setDb((prev) => ({
        ...prev,
        branches: prev.branches.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }));
      notify('success', 'Branch updated');
    },
    [notify]
  );

  const addTechnician = useCallback(
    (tech: Omit<TechnicianProfile, 'id'>) => {
      const record: TechnicianProfile = { ...tech, id: uid('tech') };
      setDb((prev) => ({
        ...prev,
        technicians: [...prev.technicians, record],
      }));
      notify('success', 'Technician added', record.name);
    },
    [notify]
  );

  const updateTechnician = useCallback(
    (id: string, patch: Partial<TechnicianProfile>) => {
      setDb((prev) => ({
        ...prev,
        technicians: prev.technicians.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      notify('success', 'Technician updated');
    },
    [notify]
  );

  const restoreBackup = useCallback(
    (raw: unknown) => {
      const check = localStorageAdapter.validateBackup(raw);
      if (!check.ok || !check.data) {
        notify('error', 'Restore failed', check.error || 'Invalid backup format.');
        return { ok: false, error: check.error };
      }
      setDb(check.data);
      notify('success', 'Backup restored', 'All validated records loaded into local workspace.');
      return { ok: true };
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDatabase();
    fresh.settings.theme = db.settings.theme;
    setDb(fresh);
    setBranchId('ALL');
    notify('info', 'Demo data reset', 'Initial realistic seed dataset restored.');
  }, [db.settings.theme, setBranchId, notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      role,
      setRole,
      can,
      branchId,
      setBranchId,
      inBranch,
      toasts,
      notify,
      dismissToast,
      getCustomer,
      getSite,
      getAsset,
      getBranch,
      getTechnician,
      addCustomer,
      updateCustomer,
      archiveCustomer,
      addSite,
      updateSite,
      addAsset,
      updateAsset,
      archiveAsset,
      addAssetDocument,
      addProject,
      updateProject,
      completeProjectHandover,
      archiveProject,
      addAmc,
      updateAmc,
      renewAmc,
      generateVisitsForAmc,
      archiveAmc,
      addVisit,
      updateVisit,
      archiveVisit,
      addTicket,
      updateTicket,
      issuePartToTicket,
      archiveTicket,
      addPart,
      updatePart,
      recordStockMovement,
      createInvoice,
      postInvoice,
      voidInvoice,
      recordPayment,
      reversePayment,
      addCommunication,
      updateCommunication,
      updateSettings,
      addBranch,
      updateBranch,
      addTechnician,
      updateTechnician,
      restoreBackup,
      resetDemoData,
    }),
    [
      db,
      role,
      setRole,
      can,
      branchId,
      setBranchId,
      inBranch,
      toasts,
      notify,
      dismissToast,
      getCustomer,
      getSite,
      getAsset,
      getBranch,
      getTechnician,
      addCustomer,
      updateCustomer,
      archiveCustomer,
      addSite,
      updateSite,
      addAsset,
      updateAsset,
      archiveAsset,
      addAssetDocument,
      addProject,
      updateProject,
      completeProjectHandover,
      archiveProject,
      addAmc,
      updateAmc,
      renewAmc,
      generateVisitsForAmc,
      archiveAmc,
      addVisit,
      updateVisit,
      archiveVisit,
      addTicket,
      updateTicket,
      issuePartToTicket,
      archiveTicket,
      addPart,
      updatePart,
      recordStockMovement,
      createInvoice,
      postInvoice,
      voidInvoice,
      recordPayment,
      reversePayment,
      addCommunication,
      updateCommunication,
      updateSettings,
      addBranch,
      updateBranch,
      addTechnician,
      updateTechnician,
      restoreBackup,
      resetDemoData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
