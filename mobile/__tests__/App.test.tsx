import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-community/geolocation', () => ({
  requestAuthorization: jest.fn((ok) => ok && ok()),
  getCurrentPosition: jest.fn((ok) =>
    ok({ coords: { latitude: -34.603722, longitude: -58.381592 } }),
  ),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { DocumentDir: '/mock/docs' },
      mkdir: jest.fn(() => Promise.resolve()),
      exists: jest.fn(() => Promise.resolve(false)),
      writeFile: jest.fn(() => Promise.resolve()),
      appendFile: jest.fn(() => Promise.resolve()),
      readFile: jest.fn(() => Promise.resolve('')),
    },
  },
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-community/slider', () => 'Slider');

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Line: 'Line',
  Polygon: 'Polygon',
  Polyline: 'Polyline',
  Rect: 'Rect',
  Text: 'SvgText',
}));

jest.mock('react-native-vision-camera', () => ({
  Camera: 'Camera',
  useCameraDevice: jest.fn(() => undefined),
  useCameraFormat: jest.fn(() => undefined),
  useCameraPermission: jest.fn(() => ({
    hasPermission: true,
    requestPermission: jest.fn(() => Promise.resolve(true)),
  })),
  useFrameProcessor: jest.fn(() => undefined),
}));

jest.mock('vision-camera-resize-plugin', () => ({
  useResizePlugin: jest.fn(() => ({ resize: jest.fn() })),
}));

jest.mock('react-native-worklets-core', () => ({
  useSharedValue: jest.fn((init) => ({ value: init })),
  useRunOnJS: jest.fn((fn) => fn),
}));

jest.mock('react-native-fast-opencv', () => ({
  OpenCV: {
    Mat: { create: jest.fn(), createFromVisionCameraFrameBuffer: jest.fn() },
    Size: { create: jest.fn() },
    Point: { create: jest.fn() },
    Scalar: { create: jest.fn() },
    PointVectorOfVectors: { create: jest.fn() },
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

import App from '../App';

test('App renders initial legacy Procesar screen cleanly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree?.toJSON()).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    tree?.unmount();
  });
});
