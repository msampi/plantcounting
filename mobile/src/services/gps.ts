import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import type { GpsCoords } from '../types/app';

let lastKnownCoords: GpsCoords | null = null;

export function resetLastKnownLocation(): void {
  lastKnownCoords = null;
}

export async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    ]);
    return (
      granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED ||
      granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED
    );
  }

  // On iOS, calling Geolocation.requestAuthorization() a second time hangs forever
  // in RNCGeolocation.mm when permission is already granted (CoreLocation does not
  // re-fire didChangeAuthorization). Geolocation.getCurrentPosition() automatically
  // triggers the iOS permission prompt on first use and resolves cleanly on every call.
  return true;
}

export async function getCurrentLocation(timeoutMs = 5000): Promise<GpsCoords> {
  const hasPermission = await requestLocationPermission();
  if (!hasPermission) {
    return lastKnownCoords ?? { lat: 0, lon: 0, available: false };
  }

  return new Promise<GpsCoords>((resolve) => {
    let settled = false;
    const finish = (coords: GpsCoords) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      if (coords.available) {
        lastKnownCoords = coords;
      }
      resolve(coords);
    };

    // Hard JS timeout guard so the "Localizando...!" modal can NEVER hang even offline
    const guardTimer = setTimeout(() => {
      finish(lastKnownCoords ?? { lat: 0, lon: 0, available: false });
    }, timeoutMs + 500);

    Geolocation.getCurrentPosition(
      (pos) => {
        finish({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          available: true,
        });
      },
      () => {
        finish(lastKnownCoords ?? { lat: 0, lon: 0, available: false });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60000,
      },
    );
  });
}
