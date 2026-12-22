import { Component, DestroyRef, Input, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, finalize, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  REPORT_CATEGORIES,
  REPORT_CATEGORY_KEYS,
  REPORT_PRIORITIES,
  REPORT_PRIORITY_KEYS,
  type DeviceLocation,
  type ReportCategory,
  type ReportInput,
  type ReportPriority,
  type ReportWeather,
} from '../../models/report.model';
import { EnrichmentService } from '../../services/enrichment.service';
import { NetworkService } from '../../services/network.service';
import { PeripheralError, PeripheralsService } from '../../services/peripherals.service';
import { ReportsService } from '../../services/reports.service';
import { ToastService } from '../../services/toast.service';

interface Coordinates {
  latitude: number;
  longitude: number;
}

@Component({
  selector: 'app-report-form',
  templateUrl: './report-form.component.html',
  standalone: false,
  styleUrls: ['./report-form.component.scss'],
})
export class ReportFormComponent implements OnInit {
  @Input() reportId: string | null = null;

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly peripherals = inject(PeripheralsService);
  private readonly enrichment = inject(EnrichmentService);
  private readonly reports = inject(ReportsService);
  private readonly network = inject(NetworkService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly coords$ = new Subject<Coordinates>();

  readonly categories = REPORT_CATEGORY_KEYS;
  readonly priorities = REPORT_PRIORITY_KEYS;
  readonly categoryLabels = REPORT_CATEGORIES;
  readonly priorityLabels = REPORT_PRIORITIES;

  readonly form = this.fb.group({
    title: this.fb.control('', [
      Validators.required,
      Validators.minLength(5),
      Validators.maxLength(80),
    ]),
    description: this.fb.control('', [
      Validators.required,
      Validators.minLength(10),
      Validators.maxLength(500),
    ]),
    category: this.fb.control<ReportCategory>('bache', Validators.required),
    priority: this.fb.control<ReportPriority>('media', Validators.required),
  });

  readonly photo = signal<string | null>(null);
  readonly location = signal<DeviceLocation | null>(null);
  readonly address = signal<string | null>(null);
  readonly weather = signal<ReportWeather | null>(null);
  readonly locating = signal(false);
  readonly photoBusy = signal(false);
  readonly enriching = signal(false);
  readonly submitting = signal(false);
  readonly formError = signal<string | null>(null);
  readonly geoError = signal<string | null>(null);
  readonly photoError = signal<string | null>(null);
  private editStatus: ReportInput['status'] = 'pendiente';

  get editing(): boolean {
    return Boolean(this.reportId);
  }

  ngOnInit(): void {
    this.coords$
      .pipe(
        debounceTime(400),
        switchMap((coords) => {
          this.enriching.set(true);
          return this.enrichment
            .enrich(coords.latitude, coords.longitude)
            .pipe(finalize(() => this.enriching.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (result.address) {
          this.address.set(result.address);
        }
        if (result.weather) {
          this.weather.set(result.weather);
        }
      });

    void this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.reports.init();
    if (this.reportId) {
      this.populateFromReport(this.reportId);
    } else {
      await this.locate();
    }
  }

  private populateFromReport(reportId: string): void {
    const report = this.reports.getById(reportId);
    if (!report) {
      this.formError.set('No se encontró el reporte solicitado. Puede que haya sido eliminado.');
      return;
    }
    this.editStatus = report.status;
    this.form.patchValue({
      title: report.title,
      description: report.description,
      category: report.category,
      priority: report.priority,
    });
    this.photo.set(report.photo ?? null);
    if (report.latitude !== undefined && report.longitude !== undefined) {
      this.location.set({
        latitude: report.latitude,
        longitude: report.longitude,
        accuracy: report.accuracy ?? 0,
      });
    }
    this.address.set(report.address ?? null);
    this.weather.set(report.weather ?? null);
  }

  async locate(): Promise<void> {
    if (this.locating()) {
      return;
    }
    this.locating.set(true);
    this.geoError.set(null);
    try {
      const position = await this.peripherals.getCurrentPosition();
      this.location.set(position);
      this.coords$.next({
        latitude: position.latitude,
        longitude: position.longitude,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo obtener la ubicación GPS.';
      this.geoError.set(message);
      await this.toast.warning(message);
    } finally {
      this.locating.set(false);
    }
  }

  async capture(source: 'camera' | 'gallery'): Promise<void> {
    if (this.photoBusy()) {
      return;
    }
    this.photoBusy.set(true);
    this.photoError.set(null);
    try {
      const photo = await this.peripherals.takePhoto(source);
      this.photo.set(photo);
      await this.toast.success('Evidencia fotográfica adjuntada.');
    } catch (error) {
      if (error instanceof PeripheralError && error.code === 'camera-cancelled') {
        return;
      }
      const message =
        error instanceof Error ? error.message : 'No se pudo adjuntar la fotografía.';
      this.photoError.set(message);
      await this.toast.error(message);
    } finally {
      this.photoBusy.set(false);
    }
  }

  removePhoto(): void {
    this.photo.set(null);
    this.photoError.set(null);
  }

  async onSubmit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.formError.set('Completa los campos obligatorios antes de guardar.');
      return;
    }
    if (this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    const value = this.form.getRawValue();
    const position = this.location();
    const input: ReportInput = {
      title: value.title.trim(),
      description: value.description.trim(),
      category: value.category,
      priority: value.priority,
      status: this.reportId ? this.editStatus : 'pendiente',
      photo: this.photo() ?? undefined,
      latitude: position?.latitude,
      longitude: position?.longitude,
      accuracy: position?.accuracy,
      address: this.address() ?? undefined,
      weather: this.weather() ?? undefined,
    };
    try {
      if (this.reportId) {
        const updated = await this.reports.update(this.reportId, input);
        if (!updated) {
          throw new Error('El reporte ya no existe localmente.');
        }
        await this.peripherals.hapticConfirm();
        await this.toast.success('Reporte actualizado correctamente.');
        await this.router.navigate(['/reporte', this.reportId], { replaceUrl: true });
      } else {
        await this.reports.create(input);
        await this.peripherals.hapticConfirm();
        await this.toast.success(
          this.network.online()
            ? 'Reporte creado correctamente.'
            : 'Reporte guardado sin conexión. Se sincronizará al recuperar señal.',
        );
        this.resetForm();
        void this.locate();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo guardar el reporte.';
      this.formError.set(message);
      await this.toast.error(message);
    } finally {
      this.submitting.set(false);
    }
  }

  cancel(): void {
    if (this.reportId) {
      void this.router.navigate(['/reporte', this.reportId]);
      return;
    }
    this.resetForm();
  }

  private resetForm(): void {
    this.form.reset({
      title: '',
      description: '',
      category: 'bache',
      priority: 'media',
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.photo.set(null);
    this.location.set(null);
    this.address.set(null);
    this.weather.set(null);
    this.photoError.set(null);
    this.geoError.set(null);
    this.formError.set(null);
  }
}
