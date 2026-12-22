import {
  Report,
  REPORT_CATEGORIES,
  REPORT_PRIORITIES,
  REPORT_STATUSES,
  ReportCategory,
  ReportInput,
  ReportPriority,
  ReportStatus,
  ReportWeather,
} from '../models/report.model';

export const WEATHER_CODES: Record<number, string> = {
  0: 'Cielo despejado',
  1: 'Mayormente despejado',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Niebla',
  48: 'Niebla con escarcha',
  51: 'Llovizna débil',
  53: 'Llovizna moderada',
  55: 'Llovizna intensa',
  61: 'Lluvia débil',
  63: 'Lluvia moderada',
  65: 'Lluvia intensa',
  71: 'Nieve débil',
  73: 'Nieve moderada',
  75: 'Nieve intensa',
  80: 'Chubascos débiles',
  81: 'Chubascos moderados',
  82: 'Chubascos fuertes',
  95: 'Tormenta eléctrica',
  96: 'Tormenta con granizo',
  99: 'Tormenta fuerte con granizo',
};

export function weatherDescription(code: number): string {
  return WEATHER_CODES[code] ?? 'Condición desconocida';
}

export function categoryLabel(category: ReportCategory): string {
  return REPORT_CATEGORIES[category] ?? category;
}

export function priorityLabel(priority: ReportPriority): string {
  return REPORT_PRIORITIES[priority] ?? priority;
}

export function statusLabel(status: ReportStatus): string {
  return REPORT_STATUSES[status] ?? status;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Fecha desconocida';
  }
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatCoordinates(latitude?: number, longitude?: number): string {
  if (latitude === undefined || longitude === undefined) {
    return 'Sin coordenadas';
  }
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function syncStateLabel(report: Report): string {
  if (report.syncState === 'pending') {
    return 'Por sincronizar';
  }
  if (report.syncState === 'error') {
    return 'Error de sincronización';
  }
  return 'Sincronizado';
}

export function reportMatches(
  report: Report,
  search: string,
  status: ReportStatus | 'todos',
  category: ReportCategory | 'todas',
): boolean {
  const term = search.trim().toLowerCase();
  if (status !== 'todos' && report.status !== status) {
    return false;
  }
  if (category !== 'todas' && report.category !== category) {
    return false;
  }
  if (!term) {
    return true;
  }
  const haystack = [
    report.title,
    report.description,
    categoryLabel(report.category),
    report.address ?? '',
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(term);
}

export function sortReports(reports: Report[]): Report[] {
  return [...reports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export interface RemoteReportData {
  app: 'georeporte';
  localId: string;
  title: string;
  description: string;
  category: ReportCategory;
  priority: ReportPriority;
  status: ReportStatus;
  photo: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  address: string | null;
  weather: ReportWeather | null;
  createdAt: string;
  updatedAt: string;
}

/** Recurso de JSONPlaceholder: el reporte viaja serializado en `body`. */
export interface RemotePost {
  id?: number | string;
  userId?: number;
  title?: string;
  body?: string;
}

export function toRemotePost(report: Report): {
  userId: number;
  title: string;
  body: string;
} {
  const data: RemoteReportData = {
    app: 'georeporte',
    localId: report.id,
    title: report.title,
    description: report.description,
    category: report.category,
    priority: report.priority,
    status: report.status,
    photo: report.photo ?? null,
    latitude: report.latitude ?? null,
    longitude: report.longitude ?? null,
    accuracy: report.accuracy ?? null,
    address: report.address ?? null,
    weather: report.weather ?? null,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
  return { userId: 1, title: 'GeoReporte', body: JSON.stringify(data) };
}

export function fromRemotePost(post: RemotePost): Report | null {
  if (post.id === undefined || post.title !== 'GeoReporte' || typeof post.body !== 'string') {
    return null;
  }
  let data: Partial<RemoteReportData>;
  try {
    data = JSON.parse(post.body) as Partial<RemoteReportData>;
  } catch {
    return null;
  }
  if (
    data.app !== 'georeporte' ||
    typeof data.title !== 'string' ||
    typeof data.description !== 'string' ||
    typeof data.category !== 'string' ||
    !(data.category in REPORT_CATEGORIES) ||
    typeof data.priority !== 'string' ||
    !(data.priority in REPORT_PRIORITIES) ||
    typeof data.status !== 'string' ||
    !(data.status in REPORT_STATUSES)
  ) {
    return null;
  }
  const now = new Date().toISOString();
  return {
    id: data.localId || String(post.id),
    remoteId: String(post.id),
    title: data.title,
    description: data.description,
    category: data.category as ReportCategory,
    priority: data.priority as ReportPriority,
    status: data.status as ReportStatus,
    photo: data.photo ?? undefined,
    latitude: data.latitude ?? undefined,
    longitude: data.longitude ?? undefined,
    accuracy: data.accuracy ?? undefined,
    address: data.address ?? undefined,
    weather: data.weather ?? undefined,
    createdAt: data.createdAt ?? now,
    updatedAt: data.updatedAt ?? now,
    syncState: 'synced',
  };
}

export function mergeRemoteWithLocal(remote: Report[], local: Report[]): Report[] {
  const remoteById = new Map(remote.map((report) => [report.id, report]));
  const mergedLocal = local.map((localReport) => {
    if (localReport.syncState !== 'synced') {
      return localReport;
    }
    const remoteReport = remoteById.get(localReport.id);
    if (!remoteReport) {
      return localReport;
    }
    remoteById.delete(localReport.id);
    return {
      ...remoteReport,
      id: localReport.id,
      remoteId: localReport.remoteId ?? remoteReport.remoteId,
      photo: remoteReport.photo ?? localReport.photo,
      syncState: 'synced' as const,
      syncError: undefined,
    };
  });
  const localIds = new Set(local.map((report) => report.id));
  const newRemote = [...remoteById.values()].filter((report) => !localIds.has(report.id));
  return sortReports([...mergedLocal, ...newRemote]);
}

export function filterReports(
  reports: Report[],
  search: string,
  status: ReportStatus | 'todos',
  category: ReportCategory | 'todas',
): Report[] {
  return sortReports(
    reports.filter((report) => reportMatches(report, search, status, category)),
  );
}

export function buildNewReport(input: ReportInput, nowIso = new Date().toISOString()): Report {
  return {
    ...input,
    id: generateId(),
    status: input.status ?? 'pendiente',
    createdAt: nowIso,
    updatedAt: nowIso,
    syncState: 'pending',
  };
}
