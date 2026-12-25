/**
 * Modular native mobile bridge using Capacitor plugins with clean web fallbacks.
 * Permissions (Camera, GPS, Notifications) are requested ONLY when the user invokes them.
 */
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function initNativeShell(onBackNavigate?: () => boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#071827' });
  } catch {}
  try {
    await SplashScreen.hide();
  } catch {}
  try {
    CapApp.addListener('backButton', ({ canGoBack }) => {
      if (onBackNavigate && onBackNavigate()) return;
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
  } catch {}
}

export async function checkOnlineStatus(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await Network.getStatus();
      return status.connected;
    } catch {}
  }
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export function subscribeConnectivity(onChange: (online: boolean) => void): () => void {
  const onOnline = () => onChange(true);
  const onOffline = () => onChange(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  let removeCap: (() => void) | null = null;
  if (Capacitor.isNativePlatform()) {
    Network.addListener('networkStatusChange', (st) => {
      onChange(st.connected);
    })
      .then((handle) => {
        removeCap = () => void handle.remove();
      })
      .catch(() => {});
  }

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    removeCap?.();
  };
}

/**
 * Request Camera permission ONLY when user taps "Take Complaint Photo".
 */
export async function captureComplaintPhoto(): Promise<{ file: File; dataUrl: string } | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const perms = await Camera.requestPermissions({ permissions: ['camera', 'photos'] });
  if (perms.camera === 'denied' && perms.photos === 'denied') {
    throw new Error('Camera permission denied. Enable it in Android App Settings to attach photos.');
  }
  const photo = await Camera.getPhoto({
    quality: 75,
    width: 1280,
    allowEditing: false,
    resultType: CameraResultType.DataUrl,
    source: CameraSource.Prompt, // Lets citizen pick Camera or Gallery
  });
  if (!photo.dataUrl) return null;
  const res = await fetch(photo.dataUrl);
  const blob = await res.blob();
  const ext = photo.format || 'jpeg';
  const file = new File([blob], `complaint_${Date.now()}.${ext}`, {
    type: blob.type || `image/${ext}`,
  });
  return { file, dataUrl: photo.dataUrl };
}

/**
 * Request GPS Location permission ONLY when user taps "Use Current GPS".
 */
export async function getCurrentGpsCoords(): Promise<{ latitude: number; longitude: number; accuracy?: number }> {
  if (Capacitor.isNativePlatform()) {
    const perms = await Geolocation.requestPermissions();
    if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
      throw new Error('Location permission denied. You can still select your village manually.');
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
    });
    return {
      latitude: Number(pos.coords.latitude.toFixed(6)),
      longitude: Number(pos.coords.longitude.toFixed(6)),
      accuracy: pos.coords.accuracy,
    };
  }

  // Standard browser geolocation fallback
  if (!('geolocation' in navigator)) {
    throw new Error('GPS location is not supported on this device.');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy: pos.coords.accuracy,
        }),
      () => reject(new Error('Could not get GPS location. Allow location permission or pick your village manually.')),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });
}

/**
 * Local device notification (free, no paid FCM required).
 * Permission requested ONLY when sending/enabling notifications.
 */
export async function sendLocalNotification(title: string, body: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return false;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 2147483000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 200) },
          smallIcon: 'ic_stat_water',
          iconColor: '#00C8E8',
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}
