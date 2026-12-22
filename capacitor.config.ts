import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.georeporte.app',
  appName: 'GeoReporte',
  webDir: 'www',
  plugins: {
    Camera: {
      promptLabelHeader: 'Evidencia fotográfica',
      promptLabelPhoto: 'Elegir de galería',
      promptLabelPicture: 'Tomar foto',
      promptLabelCancel: 'Cancelar',
    },
  },
};

export default config;
