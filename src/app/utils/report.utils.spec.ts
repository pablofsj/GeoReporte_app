import { describe, expect, it } from 'vitest';
import type { Report } from '../models/report.model';
import {
  buildNewReport,
  filterReports,
  formatCoordinates,
  fromRemotePost,
  mergeRemoteWithLocal,
  reportMatches,
  toRemotePost,
  weatherDescription,
} from './report.utils';

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'local-1',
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
    remoteId: '101',
    ...overrides,
  };
}

describe('utilidades de reportes', () => {
  it('traduce códigos WMO a descripciones legibles', () => {
    expect(weatherDescription(0)).toBe('Cielo despejado');
    expect(weatherDescription(95)).toBe('Tormenta eléctrica');
    expect(weatherDescription(123)).toBe('Condición desconocida');
  });

  it('formatea coordenadas y tolera valores ausentes', () => {
    expect(formatCoordinates(-33.4489, -70.6693)).toBe('-33.44890, -70.66930');
    expect(formatCoordinates(undefined, undefined)).toBe('Sin coordenadas');
  });

  it('filtra por texto, estado y categoría', () => {
    const reports = [
      makeReport(),
      makeReport({
        id: 'local-2',
        title: 'Luminaria apagada',
        description: 'Poste sin luz en la plaza',
        category: 'luminaria',
        status: 'resuelto',
      }),
    ];
    expect(filterReports(reports, 'paradero', 'todos', 'todas')).toHaveLength(1);
    expect(filterReports(reports, '', 'resuelto', 'todas')[0].id).toBe('local-2');
    expect(filterReports(reports, '', 'todos', 'luminaria')[0].id).toBe('local-2');
    expect(reportMatches(reports[0], 'santiago', 'pendiente', 'bache')).toBe(true);
    expect(filterReports(reports, 'inexistente', 'todos', 'todas')).toHaveLength(0);
  });

  it('construye un reporte nuevo pendiente de sincronizar', () => {
    const report = buildNewReport(
      {
        title: 'Fuga de agua',
        description: 'Fuga en la esquina de la plaza',
        category: 'fuga-agua',
        priority: 'media',
        status: 'pendiente',
      },
      '2026-03-01T12:00:00.000Z',
    );
    expect(report.id).toBeTruthy();
    expect(report.syncState).toBe('pending');
    expect(report.createdAt).toBe('2026-03-01T12:00:00.000Z');
  });

  it('serializa y recupera un reporte desde JSONPlaceholder', () => {
    const report = makeReport({ photo: 'data:image/jpeg;base64,AAAA' });
    const post = toRemotePost(report);
    expect(post.title).toBe('GeoReporte');
    expect(JSON.parse(post.body).photo).toBe(report.photo);
    const mapped = fromRemotePost({ ...post, id: 101 });
    expect(mapped).not.toBeNull();
    expect(mapped?.id).toBe(report.id);
    expect(mapped?.remoteId).toBe('101');
    expect(mapped?.photo).toBe(report.photo);
    expect(mapped?.category).toBe('bache');
  });

  it('ignora publicaciones ajenas o con JSON inválido', () => {
    expect(fromRemotePost({ id: 1, title: 'Otro', body: '{}' })).toBeNull();
    expect(fromRemotePost({ id: 1, title: 'GeoReporte', body: 'no-json' })).toBeNull();
    expect(
      fromRemotePost({ id: 1, title: 'GeoReporte', body: JSON.stringify({ app: 'georeporte' }) }),
    ).toBeNull();
  });

  it('fusiona remotos sin perder reportes locales pendientes ni la foto', () => {
    const localPending = makeReport({
      id: 'local-pending',
      title: 'Pendiente local',
      syncState: 'pending',
      remoteId: undefined,
    });
    const localSynced = makeReport({ photo: 'data:image/jpeg;base64,LOCAL' });
    const remoteSynced = makeReport({
      photo: undefined,
      title: 'Actualizado en servidor',
      status: 'resuelto',
    });
    const remoteOnly = makeReport({
      id: 'remoto-2',
      remoteId: '202',
      title: 'Solo remoto',
    });
    const merged = mergeRemoteWithLocal(
      [remoteSynced, remoteOnly],
      [localPending, localSynced],
    );
    expect(merged).toHaveLength(3);
    const updated = merged.find((item) => item.id === localSynced.id);
    expect(updated?.status).toBe('resuelto');
    expect(updated?.photo).toBe('data:image/jpeg;base64,LOCAL');
    expect(merged.some((item) => item.id === 'local-pending')).toBe(true);
    expect(merged.some((item) => item.id === 'remoto-2')).toBe(true);
  });
});
