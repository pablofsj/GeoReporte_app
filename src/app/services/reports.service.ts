import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  Report,
  ReportCategory,
  ReportInput,
  ReportStatus,
  SyncOperation,
} from '../models/report.model';
import { REPORT_CATEGORY_KEYS, REPORT_STATUS_KEYS } from '../models/report.model';
import {
  buildNewReport,
  categoryLabel,
  filterReports,
  generateId,
  mergeRemoteWithLocal,
  sortReports,
} from '../utils/report.utils';
import { NetworkService } from './network.service';
import { OfflineStorageService } from './offline-storage.service';
import { ApiError, ReportApiService } from './report-api.service';
import { ToastService } from './toast.service';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly api = inject(ReportApiService);
  private readonly storage = inject(OfflineStorageService);
  private readonly network = inject(NetworkService);
  private readonly toast = inject(ToastService);

  private readonly _reports = signal<Report[]>([]);
  readonly reports = this._reports.asReadonly();
  readonly loading = signal(false);
  readonly syncing = signal(false);
  readonly refreshing = signal(false);
  readonly initialized = signal(false);
  readonly error = signal<string | null>(null);
  readonly lastSync = signal<string | null>(null);
  readonly lastSyncSent = signal(0);
  readonly queueCount = signal(0);

  readonly filterStatus = signal<ReportStatus | 'todos'>('todos');
  readonly filterCategory = signal<ReportCategory | 'todas'>('todas');
  readonly searchTerm = signal('');

  readonly filteredReports = computed(() =>
    filterReports(
      this._reports(),
      this.searchTerm(),
      this.filterStatus(),
      this.filterCategory(),
    ),
  );

  readonly pendingCount = computed(
    () => this._reports().filter((report) => report.syncState !== 'synced').length,
  );

  readonly stats = computed(() => {
    const reports = this._reports();
    const byStatus = REPORT_STATUS_KEYS.map((status) => ({
      status,
      count: reports.filter((report) => report.status === status).length,
    }));
    const byCategory = REPORT_CATEGORY_KEYS.map((category) => ({
      category,
      label: categoryLabel(category),
      count: reports.filter((report) => report.category === category).length,
    }));
    return {
      total: reports.length,
      byStatus,
      byCategory,
      synced: reports.filter((report) => report.syncState === 'synced').length,
      pending: reports.filter((report) => report.syncState !== 'synced').length,
      withPhoto: reports.filter((report) => Boolean(report.photo)).length,
      withLocation: reports.filter((report) => report.latitude !== undefined).length,
    };
  });

  private queue: SyncOperation[] = [];
  private initPromise?: Promise<void>;
  private syncPromise: Promise<void> | null = null;
  private wasOnline = true;

  constructor() {
    effect(() => {
      const online = this.network.online();
      if (online && !this.wasOnline && this.initialized()) {
        this.wasOnline = true;
        untracked(() => void this.syncNow(true));
      } else if (!online) {
        this.wasOnline = false;
      }
    });
    void this.init();
  }

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.load();
    }
    return this.initPromise;
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [cached, queue, lastSync] = await Promise.all([
        this.storage.loadReports(),
        this.storage.loadQueue(),
        this.storage.loadLastSync(),
      ]);
      this.queue = queue;
      this.queueCount.set(queue.length);
      this._reports.set(sortReports(cached));
      this.lastSync.set(lastSync);
    } finally {
      this.loading.set(false);
      this.initialized.set(true);
    }
    if (this.network.online()) {
      await this.syncNow(true);
    }
  }

  getById(id: string): Report | undefined {
    return this._reports().find((report) => report.id === id);
  }

  setQuickFilter(status: ReportStatus | 'todos'): void {
    this.filterStatus.set(status);
  }

  async create(input: ReportInput): Promise<Report> {
    await this.init();
    const report = buildNewReport(input);
    this._reports.update((current) => sortReports([report, ...current]));
    this.enqueueUpsert(report.id);
    await this.persist();
    this.triggerSync();
    return report;
  }

  async update(id: string, changes: Partial<ReportInput>): Promise<Report | undefined> {
    await this.init();
    const existing = this.getById(id);
    if (!existing) {
      return undefined;
    }
    const updated: Report = {
      ...existing,
      ...changes,
      id: existing.id,
      remoteId: existing.remoteId,
      updatedAt: new Date().toISOString(),
      syncState: 'pending',
      syncError: undefined,
    };
    this.replaceLocal(updated);
    this.enqueueUpsert(updated.id, updated.remoteId);
    await this.persist();
    this.triggerSync();
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.init();
    const existing = this.getById(id);
    if (!existing) {
      return;
    }
    this._reports.update((current) => current.filter((report) => report.id !== id));
    if (existing.remoteId) {
      this.queue = this.queue.filter(
        (operation) => !(operation.type === 'upsert' && operation.reportId === id),
      );
      this.queue.push({
        id: generateId(),
        type: 'delete',
        reportId: id,
        remoteId: existing.remoteId,
      });
    } else {
      this.queue = this.queue.filter((operation) => operation.reportId !== id);
    }
    await this.persist();
    this.triggerSync();
  }

  async refresh(): Promise<void> {
    this.refreshing.set(true);
    try {
      if (!this.network.online()) {
        this.error.set('Sin conexión: se muestran los reportes guardados en caché local.');
        return;
      }
      await this.syncNow(true);
    } finally {
      this.refreshing.set(false);
    }
  }

  syncNow(refreshRemote = true): Promise<void> {
    if (this.syncPromise) {
      return this.syncPromise;
    }
    this.syncPromise = this.doSync(refreshRemote).finally(() => {
      this.syncPromise = null;
    });
    return this.syncPromise;
  }

  private async doSync(refreshRemote: boolean): Promise<void> {
    if (!this.network.online()) {
      return;
    }
    this.syncing.set(true);
    this.error.set(null);
    let processed = 0;
    let failed = false;
    try {
      while (this.queue.length > 0) {
        const operation = this.queue[0];
        try {
          await this.processOperation(operation);
          this.queue.shift();
          processed += 1;
          this.queueCount.set(this.queue.length);
          await this.persist();
        } catch (error) {
          failed = true;
          this.markOperationError(operation, error);
          await this.persist();
          break;
        }
      }
      if (refreshRemote && !failed) {
        const remote = await firstValueFrom(this.api.list());
        this._reports.set(mergeRemoteWithLocal(remote, this._reports()));
        await this.storage.saveReports(this._reports());
      }
      if (!failed) {
        const now = new Date().toISOString();
        this.lastSync.set(now);
        await this.storage.saveLastSync(now);
      } else if (!this.error()) {
        this.error.set('La sincronización quedó pendiente. Se reintentará al recuperar conexión.');
      }
    } catch (error) {
      failed = true;
      this.error.set(error instanceof Error ? error.message : 'No se pudo sincronizar con la API.');
    } finally {
      this.syncing.set(false);
      this.lastSyncSent.set(processed);
    }
    if (processed > 0 && !failed) {
      await this.toast.success(`Sincronización completada: ${processed} cambio(s) enviados.`);
    } else if (processed > 0 && failed) {
      await this.toast.warning(`Se enviaron ${processed} cambio(s); quedan pendientes por reintentar.`);
    }
  }

  private async processOperation(operation: SyncOperation): Promise<void> {
    if (operation.type === 'delete') {
      if (!operation.remoteId) {
        return;
      }
      try {
        await firstValueFrom(this.api.remove(operation.remoteId));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          return;
        }
        throw error;
      }
      return;
    }
    const report = this.getById(operation.reportId);
    if (!report) {
      return;
    }
    const saved = report.remoteId
      ? await firstValueFrom(this.api.update(report))
      : await firstValueFrom(this.api.create(report));
    this.replaceLocal({
      ...saved,
      id: report.id,
      remoteId: saved.remoteId ?? report.remoteId,
      photo: report.photo ?? saved.photo,
      address: report.address ?? saved.address,
      syncState: 'synced',
      syncError: undefined,
    });
  }

  private markOperationError(operation: SyncOperation, error: unknown): void {
    const message = error instanceof Error ? error.message : 'Error de sincronización.';
    this.error.set(message);
    if (operation.type !== 'upsert') {
      return;
    }
    const report = this.getById(operation.reportId);
    if (report) {
      this.replaceLocal({ ...report, syncState: 'error', syncError: message });
    }
  }

  private enqueueUpsert(reportId: string, remoteId?: string): void {
    const existing = this.queue.find(
      (operation) => operation.type === 'upsert' && operation.reportId === reportId,
    );
    if (existing) {
      existing.remoteId = remoteId ?? existing.remoteId;
      return;
    }
    this.queue.push({ id: generateId(), type: 'upsert', reportId, remoteId });
  }

  private replaceLocal(report: Report): void {
    this._reports.update((current) =>
      sortReports(current.map((item) => (item.id === report.id ? report : item))),
    );
  }

  private triggerSync(): void {
    if (this.network.online()) {
      void this.syncNow(false);
    }
  }

  private async persist(): Promise<void> {
    this.queueCount.set(this.queue.length);
    try {
      await Promise.all([
        this.storage.saveReports(this._reports()),
        this.storage.saveQueue(this.queue),
      ]);
    } catch {
      this.error.set('No se pudo guardar la caché local (posible límite de almacenamiento).');
    }
  }
}
