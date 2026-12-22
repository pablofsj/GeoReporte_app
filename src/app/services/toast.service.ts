import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular/lazy';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toastController = inject(ToastController);

  async success(message: string): Promise<void> {
    await this.show(message, 'success', 'checkmark-circle');
  }

  async error(message: string): Promise<void> {
    await this.show(message, 'danger', 'alert-circle');
  }

  async warning(message: string): Promise<void> {
    await this.show(message, 'warning', 'warning');
  }

  async info(message: string): Promise<void> {
    await this.show(message, 'primary', 'information-circle');
  }

  private async show(message: string, color: string, icon: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2800,
      color,
      icon,
      position: 'bottom',
      swipeGesture: 'vertical',
      buttons: [{ text: 'OK', role: 'cancel' }],
    });
    await toast.present();
  }
}
