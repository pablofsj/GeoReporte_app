import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, MenuController } from '@ionic/angular/lazy';
import type { ReportStatus } from '../../models/report.model';
import { formatDate } from '../../utils/report.utils';
import { ApiMonitorService } from '../../services/api-monitor.service';
import { NetworkService } from '../../services/network.service';
import { ReportsService } from '../../services/reports.service';
import { ToastService } from '../../services/toast.service';

interface QuickFilter {
  value: ReportStatus | 'todos';
  label: string;
  icon: string;
}

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  standalone: false,
  styleUrls: ['./menu.component.scss'],
})
export class MenuComponent {
  readonly reports = inject(ReportsService);
  readonly network = inject(NetworkService);
  readonly apiMonitor = inject(ApiMonitorService);
  private readonly toast = inject(ToastService);
  private readonly menu = inject(MenuController);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertController);

  readonly quickFilters: QuickFilter[] = [
    { value: 'todos', label: 'Todos los reportes', icon: 'apps-outline' },
    { value: 'pendiente', label: 'Pendientes', icon: 'time-outline' },
    { value: 'en_revision', label: 'En revisión', icon: 'construct-outline' },
    { value: 'resuelto', label: 'Resueltos', icon: 'checkmark-circle-outline' },
  ];

  readonly formatDate = formatDate;

  trackByValue(_index: number, filter: QuickFilter): string {
    return filter.value;
  }

  async quickFilter(status: ReportStatus | 'todos'): Promise<void> {
    this.reports.setQuickFilter(status);
    this.reports.searchTerm.set('');
    await this.router.navigate(['/tabs/reportes']);
    await this.menu.close();
  }

  async syncNow(): Promise<void> {
    if (!this.network.online()) {
      await this.toast.warning('Sin conexión. Los cambios se enviarán al recuperar internet.');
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

  async showCacheInfo(): Promise<void> {
    const lastCall = this.apiMonitor.lastCall();
    const stats = this.reports.stats();
    const lastSync = this.reports.lastSync();
    const message = [
      `Red: ${this.network.online() ? 'En línea' : 'Sin conexión'} (${this.network.connectionType()})`,
      `Reportes en caché: ${stats.total}`,
      `Cambios pendientes: ${this.reports.queueCount()}`,
      `Última sincronización: ${lastSync ? formatDate(lastSync) : 'Aún no sincronizada'}`,
      lastCall
        ? `Última llamada API: ${lastCall.method} ${lastCall.status} · ${lastCall.latencyMs} ms`
        : 'Última llamada API: sin registros',
    ].join('\n');
    const dialog = await this.alert.create({
      header: 'Estado de red y caché',
      message,
      cssClass: 'pre-line-alert',
      buttons: ['Cerrar'],
    });
    await dialog.present();
  }

  async showAbout(): Promise<void> {
    const dialog = await this.alert.create({
      header: 'Acerca de GeoReporte',
      message:
        'Aplicación híbrida Ionic + Angular + Capacitor para registrar incidencias urbanas con foto, GPS, dirección y clima. ' +
        'CRUD remoto en JSONPlaceholder complementado con persistencia local sincronizada, geocodificación en OpenStreetMap Nominatim y clima en Open-Meteo. ' +
        'Caché local y cola offline con Capacitor Preferences.',
      buttons: ['Entendido'],
    });
    await dialog.present();
  }
}
