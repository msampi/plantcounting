import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Share from 'react-native-share';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

type GeoState = {
  mode: 'success' | 'error' | 'hang';
  latitude: number;
  longitude: number;
};

type FsEntry = { type: 'dir' } | { type: 'file'; content: string };

export function getAsyncStorageMemory(): Map<string, string> {
  return (AsyncStorage as unknown as { __memory: Map<string, string> }).__memory;
}

export function getGeoState(): GeoState {
  return (Geolocation as unknown as { __geoState: GeoState }).__geoState;
}

export function getFsEntries(): Map<string, FsEntry> {
  return (ReactNativeBlobUtil as unknown as { __entries: Map<string, FsEntry> }).__entries;
}

export function readMockFile(path: string): string {
  const entry = getFsEntries().get(path);
  return entry && entry.type === 'file' ? entry.content : '';
}

export function getOpenFileMock(): jest.Mock {
  return ReactNativeBlobUtil.open.file as unknown as jest.Mock;
}

export function getShareMock(): jest.Mock {
  return Share.open as unknown as jest.Mock;
}

export function getCameraPermissionMock() {
  return useCameraPermission() as unknown as {
    hasPermission: boolean;
    requestPermission: jest.Mock;
  };
}

export function setCameraDeviceAvailable(available: boolean) {
  (useCameraDevice as unknown as jest.Mock).mockReturnValue(
    available ? { id: 'back' } : undefined,
  );
}

export function todayStamp(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
