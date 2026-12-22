import { Injectable, signal } from '@angular/core';

export interface ApiCallInfo {
  method: string;
  endpoint: string;
  status: number;
  latencyMs: number;
  at: string;
}

@Injectable({ providedIn: 'root' })
export class ApiMonitorService {
  readonly lastCall = signal<ApiCallInfo | null>(null);
  readonly callCount = signal(0);

  record(method: string, url: string, status: number, latencyMs: number): void {
    let endpoint = url;
    try {
      const parsed = new URL(url);
      endpoint = `${parsed.host}${parsed.pathname}`;
    } catch {
      // Se conserva la URL original si no se puede parsear.
    }
    this.callCount.update((count) => count + 1);
    this.lastCall.set({
      method,
      endpoint,
      status,
      latencyMs,
      at: new Date().toISOString(),
    });
  }
}
