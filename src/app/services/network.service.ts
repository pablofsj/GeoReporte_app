import { Injectable, signal } from '@angular/core';
import { Network, type ConnectionStatus } from '@capacitor/network';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  readonly online = signal(true);
  readonly connectionType = signal('unknown');
  readonly initialized = signal(false);

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this.applyStatus(status);
      await Network.addListener('networkStatusChange', (next) => this.applyStatus(next));
    } catch {
      // Navegadores sin Network Information API: se usa navigator.onLine como respaldo.
      this.online.set(typeof navigator === 'undefined' ? true : navigator.onLine);
    } finally {
      this.initialized.set(true);
    }
  }

  private applyStatus(status: ConnectionStatus): void {
    this.online.set(status.connected);
    this.connectionType.set(status.connectionType);
  }
}
