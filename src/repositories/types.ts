import { AppDatabase } from '../types/domain';

/**
 * Repository interface designed so a real REST/GraphQL backend adapter
 * can replace the LocalStorage adapter later without rewriting UI pages.
 * NOTE: This demo implements only LocalStorageAdapter. No backend is connected.
 */
export interface LiftCareRepository {
  load(): AppDatabase | null;
  save(db: AppDatabase): void;
  clear(): void;
  validateBackup(raw: unknown): { ok: boolean; data?: AppDatabase; error?: string };
}
