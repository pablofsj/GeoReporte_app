import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpResponse,
} from '@angular/common/http';
import { Observable, TimeoutError, catchError, map, retry, throwError, timeout, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import type { Report } from '../models/report.model';
import { fromRemotePost, toRemotePost, type RemotePost } from '../utils/report.utils';

export type ApiErrorKind = 'network' | 'timeout' | 'client' | 'server' | 'unknown';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly kind: ApiErrorKind,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (error instanceof TimeoutError || (error as Error)?.name === 'TimeoutError') {
    return new ApiError('La solicitud tardó demasiado. Verifica tu conexión e inténtalo otra vez.', 'timeout');
  }
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return new ApiError('Sin conexión con el servidor. El reporte queda en cola local.', 'network', 0);
    }
    if (error.status >= 400 && error.status < 500) {
      return new ApiError(
        error.status === 404
          ? 'El recurso ya no existe en el servidor (HTTP 404).'
          : `La API rechazó la solicitud (HTTP ${error.status}).`,
        'client',
        error.status,
      );
    }
    if (error.status >= 500) {
      return new ApiError(
        `La API presentó un error interno (HTTP ${error.status}). Se reintentará más tarde.`,
        'server',
        error.status,
      );
    }
  }
  return new ApiError('No se pudo completar la solicitud a la API.', 'unknown');
}

@Injectable({ providedIn: 'root' })
export class ReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  /**
   * GET /posts: JSONPlaceholder devuelve publicaciones de ejemplo; se mapean
   * solo las que tienen el formato GeoReporte. Los reportes propios se
   * conservan en la caché local sincronizada.
   */
  list(): Observable<Report[]> {
    return this.http
      .get<RemotePost[]>(this.baseUrl, { observe: 'response' })
      .pipe(
        timeout(8000),
        retry({
          count: 2,
          delay: (error: unknown, retryCount: number) => {
            if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500) {
              return throwError(() => error);
            }
            return timer(400 * retryCount);
          },
        }),
        map((response) => this.ensureSuccess(response)),
        map((posts) =>
          (posts ?? [])
            .map((post) => fromRemotePost(post))
            .filter((report): report is Report => report !== null),
        ),
        catchError((error: unknown) => throwError(() => toApiError(error))),
      );
  }

  /** POST /posts */
  create(report: Report): Observable<Report> {
    return this.http
      .post<RemotePost>(this.baseUrl, toRemotePost(report), { observe: 'response' })
      .pipe(
        timeout(12000),
        map((response) => this.ensureSuccess(response)),
        map((post) => {
          const created = post ? fromRemotePost(post) : null;
          if (!created) {
            throw new ApiError('La API no devolvió el reporte creado.', 'server');
          }
          return created;
        }),
        catchError((error: unknown) => throwError(() => toApiError(error))),
      );
  }

  /** PATCH /posts/:id */
  update(report: Report): Observable<Report> {
    if (!report.remoteId) {
      return throwError(() => new ApiError('El reporte aún no tiene identificador remoto.', 'client'));
    }
    return this.http
      .patch<RemotePost>(`${this.baseUrl}/${report.remoteId}`, toRemotePost(report), {
        observe: 'response',
      })
      .pipe(
        timeout(12000),
        map((response) => this.ensureSuccess(response)),
        map((post) => {
          // JSONPlaceholder responde a PATCH sin el campo `id`; se conserva el remoto.
          const updated = post ? fromRemotePost({ ...post, id: post.id ?? report.remoteId }) : null;
          if (!updated) {
            throw new ApiError('La API no devolvió el reporte actualizado.', 'server');
          }
          return updated;
        }),
        catchError((error: unknown) => throwError(() => toApiError(error))),
      );
  }

  /** DELETE /posts/:id */
  remove(remoteId: string): Observable<void> {
    return this.http.delete(`${this.baseUrl}/${remoteId}`, { observe: 'response' }).pipe(
      timeout(10000),
      map((response) => {
        this.ensureSuccess(response);
      }),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }

  private ensureSuccess<T>(response: HttpResponse<T>): T {
    if (response.status < 200 || response.status >= 300) {
      throw new ApiError(
        `Respuesta inesperada de la API (HTTP ${response.status}).`,
        response.status >= 500 ? 'server' : 'client',
        response.status,
      );
    }
    return response.body as T;
  }
}
