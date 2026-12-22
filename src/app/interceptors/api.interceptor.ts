import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { tap } from 'rxjs';
import { ApiMonitorService } from '../services/api-monitor.service';

const TRACKED_HOSTS = ['jsonplaceholder.typicode.com', 'openstreetmap.org', 'open-meteo.com'];

function isTracked(url: string): boolean {
  return TRACKED_HOSTS.some((host) => url.includes(host));
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isTracked(req.url)) {
    return next(req);
  }
  const monitor = inject(ApiMonitorService);
  let headers = req.headers.set('Accept', 'application/json');
  if (req.url.includes('jsonplaceholder')) {
    headers = headers.set('X-GeoReporte-Client', 'GeoReporte/1.0');
  }
  if (req.url.includes('nominatim')) {
    headers = headers.set('Accept-Language', 'es');
  }
  const started = now();
  return next(req.clone({ headers })).pipe(
    tap({
      next: (event: HttpEvent<unknown>) => {
        if (event instanceof HttpResponse) {
          const latency = Math.round(now() - started);
          monitor.record(req.method, req.url, event.status, latency);
          console.info(
            `[GeoReporte API] ${req.method} ${req.url.split('?')[0]} -> ${event.status} (${latency} ms)`,
          );
        }
      },
      error: (error: unknown) => {
        const latency = Math.round(now() - started);
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        monitor.record(req.method, req.url, status, latency);
        console.warn(
          `[GeoReporte API] ${req.method} ${req.url.split('?')[0]} -> ${status} (${latency} ms)`,
        );
      },
    }),
  );
};
