import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController } from '@ionic/angular/lazy';
import {
  REPORT_CATEGORIES,
  REPORT_PRIORITIES,
  REPORT_STATUSES,
  REPORT_STATUS_KEYS,
  type Report,
  type ReportStatus,
} from '../../models/report.model';
import { PeripheralsService } from '../../services/peripherals.service';
import { ReportsService } from '../../services/reports.service';
import { ToastService } from '../../services/toast.service';
import {
  categoryLabel,
  formatCoordinates,
  formatDate,
  priorityLabel,
  statusLabel,
  syncStateLabel,
} from '../../utils/report.utils';

@Component({
  selector: 'app-report-detail',
  templateUrl: './report-detail.page.html',
  standalone: false,
  styleUrls: ['./report-detail.page.scss'],
})
export class ReportDetailPage implements OnInit {
  readonly reports = inject(ReportsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertController);
  private readonly toast = inject(ToastService);
  private readonly peripherals = inject(PeripheralsService);

  readonly reportId = signal('');
  readonly report = computed(() => this.reports.getById(this.reportId()));
  readonly statuses = REPORT_STATUS_KEYS;
  readonly statusLabels = REPORT_STATUSES;
  readonly categoryLabels = REPORT_CATEGORIES;
  readonly priorityLabels = REPORT_PRIORITIES;

  readonly categoryLabel = categoryLabel;
  readonly priorityLabel = priorityLabel;
  readonly statusLabel = statusLabel;
  readonly syncStateLabel = syncStateLabel;
  readonly formatDate = formatDate;
  readonly formatCoordinates = formatCoordinates;

  ngOnInit(): void {
    this.reportId.set(this.route.snapshot.paramMap.get('id') ?? '');
    void this.reports.init();
  }

  async changeStatus(event: Event): Promise<void> {
    const value = (event as CustomEvent<{ value?: ReportStatus }>).detail?.value;
    const current = this.report();
    if (!current || !value || current.status === value) {
      return;
    }
    await this.reports.update(current.id, { status: value });
    await this.peripherals.hapticConfirm();
    await this.toast.success(`Estado actualizado a "${this.statusLabel(value)}".`);
  }

  editReport(report: Report): void {
    void this.router.navigate(['/reporte', report.id, 'editar']);
  }

  async confirmDelete(report: Report): Promise<void> {
    const dialog = await this.alert.create({
      header: 'Eliminar reporte',
      message: `¿Seguro que deseas eliminar "${report.title}"? Esta acción no se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            void this.deleteReport(report);
          },
        },
      ],
    });
    await dialog.present();
  }

  private async deleteReport(report: Report): Promise<void> {
    await this.reports.delete(report.id);
    await this.peripherals.hapticConfirm();
    await this.toast.success('Reporte eliminado correctamente.');
    await this.router.navigate(['/tabs/reportes'], { replaceUrl: true });
  }

  osmLink(report: Report): string {
    if (report.latitude === undefined || report.longitude === undefined) {
      return 'https://www.openstreetmap.org/';
    }
    return `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=17/${report.latitude}/${report.longitude}`;
  }
}
