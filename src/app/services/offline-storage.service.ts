import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import type { Report, SyncOperation } from '../models/report.model';

const REPORTS_KEY = 'georeporte:reports';
const QUEUE_KEY = 'georeporte:queue';
const LAST_SYNC_KEY = 'georeporte:lastSync';

@Injectable({ providedIn: 'root' })
export class OfflineStorageService {
  async loadReports(): Promise<Report[]> {
    return this.readJson<Report[]>(REPORTS_KEY, []);
  }

  async saveReports(reports: Report[]): Promise<void> {
    await Preferences.set({ key: REPORTS_KEY, value: JSON.stringify(reports) });
  }

  async loadQueue(): Promise<SyncOperation[]> {
    return this.readJson<SyncOperation[]>(QUEUE_KEY, []);
  }

  async saveQueue(queue: SyncOperation[]): Promise<void> {
    await Preferences.set({ key: QUEUE_KEY, value: JSON.stringify(queue) });
  }

  async loadLastSync(): Promise<string | null> {
    const { value } = await Preferences.get({ key: LAST_SYNC_KEY });
    return value;
  }

  async saveLastSync(iso: string): Promise<void> {
    await Preferences.set({ key: LAST_SYNC_KEY, value: iso });
  }

  async clearCache(): Promise<void> {
    await Preferences.remove({ key: REPORTS_KEY });
    await Preferences.remove({ key: QUEUE_KEY });
    await Preferences.remove({ key: LAST_SYNC_KEY });
  }

  private async readJson<T>(key: string, fallback: T): Promise<T> {
    try {
      const { value } = await Preferences.get({ key });
      if (!value) {
        return fallback;
      }
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
}
