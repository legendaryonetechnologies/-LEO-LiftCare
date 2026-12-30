import { AppDatabase } from '../types/domain';
import { SCHEMA_VERSION, STORAGE_KEY } from '../config/constants';
import { LiftCareRepository } from './types';

const REQUIRED_ARRAY_KEYS: (keyof AppDatabase)[] = [
  'branches',
  'technicians',
  'customers',
  'sites',
  'assets',
  'projects',
  'amcs',
  'visits',
  'tickets',
  'parts',
  'stockMovements',
  'invoices',
  'payments',
  'communications',
  'auditLog',
];

export const localStorageAdapter: LiftCareRepository = {
  load(): AppDatabase | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const check = this.validateBackup(parsed);
      if (!check.ok || !check.data) return null;
      return check.data;
    } catch {
      return null;
    }
  },

  save(db: AppDatabase): void {
    try {
      const payload: AppDatabase = {
        ...db,
        schemaVersion: SCHEMA_VERSION,
        lastSavedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('LEO LiftCare: failed to persist to LocalStorage', err);
    }
  },

  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  },

  validateBackup(raw: unknown): { ok: boolean; data?: AppDatabase; error?: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Backup file is not a valid JSON object.' };
    }
    const obj = raw as Record<string, unknown>;
    if (typeof obj.schemaVersion !== 'number') {
      return { ok: false, error: 'Missing numeric schemaVersion.' };
    }
    if (!obj.settings || typeof obj.settings !== 'object') {
      return { ok: false, error: 'Missing settings object in backup.' };
    }
    for (const key of REQUIRED_ARRAY_KEYS) {
      if (!Array.isArray(obj[key])) {
        return { ok: false, error: `Missing or invalid collection "${key}".` };
      }
    }

    const db = obj as unknown as AppDatabase;

    // Relationship integrity checks
    const branchIds = new Set(db.branches.map((b) => b.id));
    const customerIds = new Set(db.customers.map((c) => c.id));
    const siteIds = new Set(db.sites.map((s) => s.id));
    const assetIds = new Set(db.assets.map((a) => a.id));

    for (const site of db.sites) {
      if (!customerIds.has(site.customerId)) {
        return { ok: false, error: `Site "${site.name}" references missing customerId "${site.customerId}".` };
      }
    }
    for (const asset of db.assets) {
      if (!branchIds.has(asset.branchId) || !customerIds.has(asset.customerId) || !siteIds.has(asset.siteId)) {
        return { ok: false, error: `Asset "${asset.assetId}" has broken branch/customer/site reference.` };
      }
    }
    for (const prj of db.projects) {
      if (!assetIds.has(prj.assetId)) {
        return { ok: false, error: `Project "${prj.refCode}" references missing assetId "${prj.assetId}".` };
      }
    }
    for (const amc of db.amcs) {
      if (!assetIds.has(amc.assetId)) {
        return { ok: false, error: `AMC "${amc.refCode}" references missing assetId "${amc.assetId}".` };
      }
    }

    return { ok: true, data: db };
  },
};
