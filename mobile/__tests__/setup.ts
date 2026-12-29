const mockAsyncStorageMemory = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) =>
    Promise.resolve(mockAsyncStorageMemory.has(key) ? mockAsyncStorageMemory.get(key)! : null),
  ),
  setItem: jest.fn((key: string, value: string) => {
    mockAsyncStorageMemory.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    mockAsyncStorageMemory.delete(key);
    return Promise.resolve();
  }),
  clear: jest.fn(() => {
    mockAsyncStorageMemory.clear();
    return Promise.resolve();
  }),
  __memory: mockAsyncStorageMemory,
}));

const mockGeoState = {
  mode: 'success' as 'success' | 'error' | 'hang',
  latitude: -34.603722,
  longitude: -58.381592,
};

jest.mock('@react-native-community/geolocation', () => ({
  requestAuthorization: jest.fn((ok?: () => void) => ok && ok()),
  getCurrentPosition: jest.fn(
    (
      success: (pos: { coords: { latitude: number; longitude: number } }) => void,
      error?: () => void,
    ) => {
      if (mockGeoState.mode === 'hang') {
        return;
      }
      if (mockGeoState.mode === 'error') {
        error && error();
        return;
      }
      success({
        coords: {
          latitude: mockGeoState.latitude,
          longitude: mockGeoState.longitude,
        },
      });
    },
  ),
  __geoState: mockGeoState,
}));

type MockFsEntry = { type: 'dir' } | { type: 'file'; content: string };
const mockFsEntries = new Map<string, MockFsEntry>();

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { DocumentDir: '/mock/docs' },
      mkdir: jest.fn(async (dir: string) => {
        mockFsEntries.set(dir, { type: 'dir' });
      }),
      exists: jest.fn(async (path: string) => mockFsEntries.has(path)),
      writeFile: jest.fn(async (path: string, content: string) => {
        mockFsEntries.set(path, { type: 'file', content });
      }),
      appendFile: jest.fn(async (path: string, content: string) => {
        const prev = mockFsEntries.get(path);
        const previous = prev && prev.type === 'file' ? prev.content : '';
        mockFsEntries.set(path, { type: 'file', content: previous + content });
      }),
      readFile: jest.fn(async (path: string) => {
        const entry = mockFsEntries.get(path);
        return entry && entry.type === 'file' ? entry.content : '';
      }),
      ls: jest.fn(async (dir: string) =>
        [...mockFsEntries.keys()]
          .filter((path) => path.startsWith(`${dir}/`))
          .map((path) => path.slice(dir.length + 1)),
      ),
    },
    open: { file: jest.fn(() => Promise.resolve()) },
    __entries: mockFsEntries,
  },
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-community/slider', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Slider = (props: {
    value?: number;
    disabled?: boolean;
    onValueChange?: (value: number) => void;
    minimumValue?: number;
    maximumValue?: number;
  }) =>
    React.createElement(View, {
      accessible: true,
      accessibilityRole: 'adjustable',
      accessibilityState: { disabled: !!props.disabled },
      accessibilityValue: { now: props.value, min: props.minimumValue, max: props.maximumValue },
      onValueChange: (value: number) => {
        if (!props.disabled && props.onValueChange) {
          props.onValueChange(value);
        }
      },
    });
  return Slider;
});

jest.mock('react-native-safe-area-context', () => {
  const ReactNative = require('react');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  Line: 'Line',
  Path: 'Path',
  Polygon: 'Polygon',
  Polyline: 'Polyline',
  Rect: 'Rect',
  Text: 'SvgText',
}));

const mockCameraPermission = {
  hasPermission: true,
  requestPermission: jest.fn(() => Promise.resolve(true)),
};

const mockCameraDevice: { id: string } | undefined = { id: 'back' };

jest.mock('react-native-vision-camera', () => ({
  Camera: 'Camera',
  useCameraDevice: jest.fn(() => mockCameraDevice),
  useCameraFormat: jest.fn(() => undefined),
  useCameraPermission: jest.fn(() => mockCameraPermission),
  useFrameProcessor: jest.fn(() => undefined),
  __permission: mockCameraPermission,
  __device: mockCameraDevice,
}));

jest.mock('vision-camera-resize-plugin', () => ({
  useResizePlugin: jest.fn(() => ({ resize: jest.fn() })),
}));

jest.mock('react-native-worklets-core', () => ({
  useSharedValue: jest.fn((init: unknown) => ({ value: init })),
  useRunOnJS: jest.fn((fn: unknown) => fn),
}));

beforeEach(() => {
  mockAsyncStorageMemory.clear();
  mockFsEntries.clear();
  mockGeoState.mode = 'success';
  mockGeoState.latitude = -34.603722;
  mockGeoState.longitude = -58.381592;
  mockCameraPermission.hasPermission = true;
  mockCameraPermission.requestPermission.mockClear();
  mockCameraPermission.requestPermission.mockResolvedValue(true);
  const visionCamera = require('react-native-vision-camera');
  visionCamera.useCameraDevice.mockReturnValue({ id: 'back' });
});

jest.mock('react-native-fast-opencv', () => ({
  OpenCV: {
    Mat: { create: jest.fn(), createFromVisionCameraFrameBuffer: jest.fn() },
    Size: { create: jest.fn() },
    Rect: { create: jest.fn() },
    Point: { create: jest.fn() },
    Scalar: { create: jest.fn() },
    PointVectorOfVectors: { create: jest.fn() },
    getStructuringElement: jest.fn(),
  },
  ColorConversionCodes: {},
  ContourApproximationModes: {},
  DataTypes: {},
  LineTypes: {},
  MorphShapes: {},
  MorphTypes: {},
  RetrievalModes: {},
  ThresholdTypes: {},
}));