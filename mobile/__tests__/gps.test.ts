import { PermissionsAndroid, Platform } from 'react-native';
import { getCurrentLocation, resetLastKnownLocation } from '../src/services/gps';
import { getGeoState } from './helpers';

describe('gps', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    resetLastKnownLocation();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    jest.useRealTimers();
  });

  test('returns the current coordinates when the fix succeeds', async () => {
    await expect(getCurrentLocation()).resolves.toEqual({
      lat: -34.603722,
      lon: -58.381592,
      available: true,
    });
  });

  test('falls back to the last known fix when a later read fails', async () => {
    await getCurrentLocation();
    getGeoState().mode = 'error';

    await expect(getCurrentLocation()).resolves.toEqual({
      lat: -34.603722,
      lon: -58.381592,
      available: true,
    });
  });

  test('returns unavailable zeros when GPS fails and there is no previous fix', async () => {
    getGeoState().mode = 'error';

    await expect(getCurrentLocation()).resolves.toEqual({
      lat: 0,
      lon: 0,
      available: false,
    });
  });

  test('never hangs: the JS timeout guard resolves even if the native callback never fires', async () => {
    jest.useFakeTimers();
    getGeoState().mode = 'hang';

    const pending = getCurrentLocation(100);
    await jest.advanceTimersByTimeAsync(700);
    await expect(pending).resolves.toEqual({
      lat: 0,
      lon: 0,
      available: false,
    });
  });

  test('on Android, a denied location permission returns unavailable without calling GPS', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue({
      [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION]: PermissionsAndroid.RESULTS.DENIED,
      [PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION]: PermissionsAndroid.RESULTS.DENIED,
    } as never);

    await expect(getCurrentLocation()).resolves.toEqual({
      lat: 0,
      lon: 0,
      available: false,
    });
  });
});
