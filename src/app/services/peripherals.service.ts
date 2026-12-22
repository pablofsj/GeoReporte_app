import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  Camera,
  CameraResultType,
  CameraSource,
  type CameraPermissionType,
} from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { DeviceLocation } from '../models/report.model';

export type PeripheralErrorCode =
  | 'camera-denied'
  | 'camera-cancelled'
  | 'camera-failed'
  | 'geo-denied'
  | 'geo-failed';

export class PeripheralError extends Error {
  constructor(
    public readonly code: PeripheralErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'PeripheralError';
  }
}

export async function compressDataUrl(
  dataUrl: string,
  maxWidth = 800,
  quality = 0.65,
): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return dataUrl;
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / image.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(dataUrl);
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

@Injectable({ providedIn: 'root' })
export class PeripheralsService {
  private readonly native = Capacitor.getPlatform() !== 'web';

  async takePhoto(source: 'camera' | 'gallery'): Promise<string> {
    const permission: CameraPermissionType = source === 'camera' ? 'camera' : 'photos';
    try {
      if (this.native) {
        const current = await Camera.checkPermissions();
        if (current[permission] !== 'granted') {
          const requested = await Camera.requestPermissions({ permissions: [permission] });
          if (requested[permission] !== 'granted') {
            throw new PeripheralError(
              'camera-denied',
              'Permiso de cámara o galería denegado. Habilítalo en los ajustes del dispositivo.',
            );
          }
        }
      }
      const photo = await Camera.getPhoto({
        quality: 60,
        width: 1024,
        height: 768,
        correctOrientation: true,
        allowEditing: false,
        webUseInput: true,
        resultType: CameraResultType.DataUrl,
        source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
        promptLabelHeader: 'Evidencia fotográfica',
        promptLabelCancel: 'Cancelar',
        promptLabelPhoto: 'Elegir de galería',
        promptLabelPicture: 'Tomar foto',
      });
      if (!photo.dataUrl) {
        throw new PeripheralError(
          'camera-failed',
          'No se pudo obtener la imagen. Intenta nuevamente.',
        );
      }
      return await compressDataUrl(photo.dataUrl);
    } catch (error) {
      if (error instanceof PeripheralError) {
        throw error;
      }
      const message = String((error as Error)?.message ?? error).toLowerCase();
      if (message.includes('cancel')) {
        throw new PeripheralError('camera-cancelled', 'Captura cancelada.');
      }
      throw new PeripheralError(
        'camera-failed',
        'No se pudo acceder a la cámara o galería. Revisa los permisos o el hardware.',
      );
    }
  }

  async getCurrentPosition(): Promise<DeviceLocation> {
    try {
      if (this.native) {
        const current = await Geolocation.checkPermissions();
        if (current.location !== 'granted') {
          const requested = await Geolocation.requestPermissions({ permissions: ['location'] });
          if (requested.location !== 'granted') {
            throw new PeripheralError(
              'geo-denied',
              'Permiso de ubicación denegado. Actívalo para adjuntar el GPS del reporte.',
            );
          }
        }
      }
      const position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      });
      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? 0,
      };
    } catch (error) {
      if (error instanceof PeripheralError) {
        throw error;
      }
      const geoError = error as { code?: number; message?: string };
      if (geoError?.code === 1 || String(geoError?.message ?? '').toLowerCase().includes('denied')) {
        throw new PeripheralError(
          'geo-denied',
          'No hay permiso de ubicación. Habilita el GPS en el navegador o dispositivo.',
        );
      }
      if (geoError?.code === 3) {
        throw new PeripheralError(
          'geo-failed',
          'El GPS tardó demasiado en responder. Intenta nuevamente o ingresa el reporte sin coordenadas.',
        );
      }
      throw new PeripheralError(
        'geo-failed',
        'No se pudieron obtener las coordenadas. Verifica que el GPS esté activo.',
      );
    }
  }

  async hapticConfirm(): Promise<void> {
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {
      // Haptics no está disponible en todos los navegadores; la acción principal continúa.
    }
  }
}
