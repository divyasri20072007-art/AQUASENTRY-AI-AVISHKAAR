import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.gov.ap.aquasentry',
  appName: 'AquaSentry AI',
  webDir: 'dist',
  backgroundColor: '#071827',
  android: {
    allowMixedContent: true, // Required when testing against local HTTP dev backend (e.g. http://10.0.2.2:8000)
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#071827',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#071827',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_water',
      iconColor: '#00C8E8',
    },
  },
};

export default config;
