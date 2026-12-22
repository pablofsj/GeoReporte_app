import { Component, computed, inject } from '@angular/core';
import { REPORT_STATUSES, type ReportStatus } from '../../models/report.model';
import { ApiMonitorService } from '../../services/api-monitor.service';
import { NetworkService } from '../../services/network.service';
import { ReportsService } from '../../services/reports.service';
import { ToastService } from '../../services/toast.service';
import { formatDate, statusLabel } from '../../utils/report.utils';

const STATUS_ICONS: Record<ReportStatus, string> = {
  pendiente: 'time-outline',
  en_revision: 'construct-outline',
  resuelto: 'checkmark-circle-outline',
};

@Component({
  selector: 'app-summary',
  templateUrl: './summary.page.html',
  standalone: false,
  styleUrls: ['./summary.page.scss'],
})
export class SummaryPage {
  readonly reports = inject(ReportsService);
  readonly network = inject(NetworkService);
  readonly apiMonitor = inject(ApiMonitorService);
  private readonly toast = inject(ToastService);

  readonly statusLabels = REPORT_STATUSES;
  readonly formatDate = formatDate;
  readonly statusCards = computed(() =>
    this.reports.stats().byStatus.map((item) => ({
      ...item,
      label: statusLabel(item.status),
      icon: STATUS_ICONS[item.status],
    })),
  );
  readonly maxCategory = computed(() =>
    Math.max(1, ...this.reports.stats().byCategory.map((item) => item.count)),
  );

  trackByStatus(_index: number, item: { status: ReportStatus }): string {
    return item.status;
  }

  trackByCategory(_index: number, item: { category: string }): string {
    return item.category;
  }

  barWidth(count: number): number {
    return Math.round((count / this.maxCategory()) * 100);
  }

  async syncNow(): Promise<void> {
    if (!this.network.online()) {
      await this.toast.warning('Sin conexión. Los cambios locales se enviarán al recuperar internet.');
      return;
    }
    await this.reports.syncNow(true);
    const error = this.reports.error();
    if (error) {
      await this.toast.error(error);
    } else if (this.reports.lastSyncSent() === 0) {
      await this.toast.info('Reportes actualizados desde la API.');
    }
  }
}
