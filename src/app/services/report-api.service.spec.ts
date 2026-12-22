import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Report } from '../models/report.model';
import { formatNominatimAddress } from './enrichment.service';
import { ApiError, ReportApiService, toApiError } from './report-api.service';
import { toRemotePost } from '../utils/report.utils';

const report: Report = {
  id: 'local-abc',
  remoteId: '101',
  title: 'Bache en la calzada',
  description: 'Bache profundo frente al paradero',
  category: 'bache',
  priority: 'alta',
  status: 'pendiente',
  address: 'Av. Siempre Viva 123, Santiago',
  latitude: -33.4489,
  longitude: -70.6693,
  accuracy: 12,
  createdAt: '2026-01-02T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
  syncState: 'synced',
};

describe('ReportApiService', () => {
  let service: ReportApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), ReportApiService],
    });
    service = TestBed.inject(ReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lista solo publicaciones con formato GeoReporte', () => {
    const post = toRemotePost(report);
    let result: Report[] = [];
    service.list().subscribe((reports) => (result = reports));
    const request = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts');
    expect(request.request.method).toBe('GET');
    request.flush([
      { id: 1, userId: 1, title: 'sunt aut facere', body: 'texto cualquiera' },
      { id: 101, ...post },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('local-abc');
    expect(result[0].remoteId).toBe('101');
  });

  it('crea con POST y mapea el identificador remoto', () => {
    const post = toRemotePost(report);
    let created: Report | undefined;
    service.create(report).subscribe((value) => (created = value));
    const request = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.title).toBe('GeoReporte');
    request.flush({ id: 101, ...post }, { status: 201, statusText: 'Created' });
    expect(created?.id).toBe('local-abc');
    expect(created?.remoteId).toBe('101');
    expect(created?.syncState).toBe('synced');
  });

  it('actualiza con PATCH aunque la respuesta no incluya id', () => {
    let updated: Report | undefined;
    service.update(report).subscribe((value) => (updated = value));
    const request = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts/101');
    expect(request.request.method).toBe('PATCH');
    const postWithoutId = toRemotePost(report);
    request.flush({ ...postWithoutId, body: toRemotePost({ ...report, status: 'resuelto' }).body });
    expect(updated?.remoteId).toBe('101');
    expect(updated?.status).toBe('resuelto');
    expect(updated?.id).toBe('local-abc');
  });

  it('elimina con DELETE', () => {
    let completed = false;
    service.remove('101').subscribe({ complete: () => (completed = true) });
    const request = httpMock.expectOne('https://jsonplaceholder.typicode.com/posts/101');
    expect(request.request.method).toBe('DELETE');
    request.flush({}, { status: 200, statusText: 'OK' });
    expect(completed).toBe(true);
  });

  it('clasifica errores HTTP y de red', () => {
    const offline = toApiError(new HttpErrorResponse({ status: 0 }));
    expect(offline).toBeInstanceOf(ApiError);
    expect(offline.kind).toBe('network');
    const notFound = toApiError(new HttpErrorResponse({ status: 404 }));
    expect(notFound.kind).toBe('client');
    expect(notFound.status).toBe(404);
    const server = toApiError(new HttpErrorResponse({ status: 503 }));
    expect(server.kind).toBe('server');
    expect(server.status).toBe(503);
  });
});

describe('formatNominatimAddress', () => {
  it('arma una dirección legible con calle, comuna y región', () => {
    expect(
      formatNominatimAddress({
        address: {
          road: 'Virginia Opazo',
          city: 'Santiago',
          state: 'Región Metropolitana de Santiago',
        },
      }),
    ).toBe('Virginia Opazo, Santiago, Región Metropolitana de Santiago');
  });

  it('usa display_name cuando no hay detalle estructurado', () => {
    expect(
      formatNominatimAddress({
        display_name: 'Calle 1, Comuna 2, Región 3, País',
      }),
    ).toBe('Calle 1, Comuna 2, Región 3');
  });

  it('devuelve null sin datos', () => {
    expect(formatNominatimAddress({})).toBeNull();
  });
});
