import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
  REPORT_STATUSES,
  REPORT_STATUS_KEYS,
  type Report,
  type ReportCategory,
  type ReportStatus,
} from '../../models/report.model';
import { NetworkService } from '../../services/network.service';
import { ReportsService } from '../../services/reports.service';
import {
  categoryLabel,
  formatCoordinates,
  formatDate,
  priorityLabel,
  statusLabel,
  syncStateLabel,
} from '../../utils/report.utils';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-reports',
  templateUrl: './reports.page.html',
  standalone: false,
  styleUrls: ['./reports.page.scss'],
})
export class ReportsPage implements OnInit {
  readonly reports = inject(ReportsService);
  readonly network = inject(NetworkService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();

  readonly searchInput = signal('');
  readonly visibleCount = signal(PAGE_SIZE);

  readonly statusFilters: Array<ReportStatus | 'todos'> = ['todos', ...REPORT_STATUS_KEYS];
  readonly categories = REPORT_CATEGORY_KEYS;
  readonly categoryLabels = REPORT_CATEGORIES;
  readonly statusLabels = REPORT_STATUSES;

  readonly categoryLabel = categoryLabel;
  readonly priorityLabel = priorityLabel;
  readonly statusLabel = statusLabel;
  readonly syncStateLabel = syncStateLabel;
  readonly formatDate = formatDate;
  readonly formatCoordinates = formatCoordinates;

  readonly initialLoading = computed(
    () =>
      (this.reports.loading() || this.reports.syncing()) && this.reports.reports().length === 0,
  );
  readonly visibleReports = computed(() =>
    this.reports.filteredReports().slice(0, this.visibleCount()),
  );
  readonly hasMore = computed(
    () => this.visibleReports().length < this.reports.filteredReports().length,
  );
  readonly hasActiveFilters = computed(
    () =>
      this.reports.filterStatus() !== 'todos' ||
      this.reports.filterCategory() !== 'todas' ||
      this.reports.searchTerm().trim().length > 0,
  );

  ngOnInit(): void {
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.reports.searchTerm.set(term);
        this.visibleCount.set(PAGE_SIZE);
      });
  }

  /** Ciclo de vida de vistas Ionic: se ejecuta cada vez que la página queda visible. */
  ionViewWillEnter(): void {
    this.visibleCount.set(PAGE_SIZE);
    void this.reports.init();
  }

  onSearch(event: Event): void {
    const value = (event as CustomEvent<{ value?: string }>).detail?.value ?? '';
    this.searchInput.set(value);
    this.search$.next(value.trim().toLowerCase());
  }

  onStatusChange(event: Event): void {
    const value = (event as CustomEvent<{ value?: ReportStatus | 'todos' }>).detail?.value;
    this.reports.filterStatus.set(value ?? 'todos');
    this.visibleCount.set(PAGE_SIZE);
  }

  onCategoryChange(event: Event): void {
    const value = (event as CustomEvent<{ value?: ReportCategory | 'todas' }>).detail?.value;
    this.reports.filterCategory.set(value ?? 'todas');
    this.visibleCount.set(PAGE_SIZE);
  }

  retry(): void {
    void this.reports.refresh();
  }

  clearFilters(): void {
    this.reports.filterStatus.set('todos');
    this.reports.filterCategory.set('todas');
    this.reports.searchTerm.set('');
    this.searchInput.set('');
    this.visibleCount.set(PAGE_SIZE);
  }

  openReport(report: Report): void {
    void this.router.navigate(['/reporte', report.id]);
  }

  createReport(): void {
    void this.router.navigate(['/tabs/nuevo']);
  }

  async onRefresh(event: Event): Promise<void> {
    await this.reports.refresh();
    const detail = (event as CustomEvent<{ complete?: () => Promise<void> }>).detail;
    await detail?.complete?.();
  }

  onInfinite(event: Event): void {
    if (!this.hasMore()) {
      (event as CustomEvent<{ complete?: () => Promise<void> }>).detail?.complete?.();
      return;
    }
    this.visibleCount.update((count) => count + PAGE_SIZE);
    const detail = (event as CustomEvent<{ complete?: () => Promise<void> }>).detail;
    setTimeout(() => void detail?.complete?.(), 250);
  }

  trackById(_index: number, report: Report): string {
    return report.id;
  }
}
