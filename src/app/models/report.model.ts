export const REPORT_CATEGORIES = {
  bache: 'Bache en calzada',
  luminaria: 'Luminaria apagada',
  microbasural: 'Microbasural',
  senaletica: 'Señalética dañada',
  'fuga-agua': 'Fuga de agua',
  otro: 'Otro',
} as const;

export type ReportCategory = keyof typeof REPORT_CATEGORIES;

export const REPORT_CATEGORY_KEYS = Object.keys(REPORT_CATEGORIES) as ReportCategory[];

export const REPORT_PRIORITIES = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
} as const;

export type ReportPriority = keyof typeof REPORT_PRIORITIES;

export const REPORT_PRIORITY_KEYS = Object.keys(REPORT_PRIORITIES) as ReportPriority[];

export const REPORT_STATUSES = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  resuelto: 'Resuelto',
} as const;

export type ReportStatus = keyof typeof REPORT_STATUSES;

export const REPORT_STATUS_KEYS = Object.keys(REPORT_STATUSES) as ReportStatus[];

export type SyncState = 'synced' | 'pending' | 'error';

export interface ReportWeather {
  temperature: number;
  code: number;
  condition: string;
}

export interface Report {
  id: string;
  title: string;
  description: string;
  category: ReportCategory;
  priority: ReportPriority;
  status: ReportStatus;
  photo?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  address?: string;
  weather?: ReportWeather;
  createdAt: string;
  updatedAt: string;
  remoteId?: string;
  syncState: SyncState;
  syncError?: string;
}

export type ReportInput = Pick<
  Report,
  | 'title'
  | 'description'
  | 'category'
  | 'priority'
  | 'status'
  | 'photo'
  | 'latitude'
  | 'longitude'
  | 'accuracy'
  | 'address'
  | 'weather'
>;

export interface SyncOperation {
  id: string;
  type: 'upsert' | 'delete';
  reportId: string;
  remoteId?: string;
}

export interface DeviceLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface LocationEnrichment {
  address: string | null;
  weather: ReportWeather | null;
}
