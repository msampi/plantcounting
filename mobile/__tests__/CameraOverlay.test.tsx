import React from 'react';
import { render } from '@testing-library/react-native';
import { CameraOverlay } from '../src/components/CameraOverlay';
import { computeCalibrationGeometry } from '../src/engine/pdiMath';
import { EMPTY_METRICS, type FrameOverlayState } from '../src/types/app';

function overlay(mode: 'calibrate' | 'count'): FrameOverlayState {
  const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
  return {
    mode,
    width: 480,
    height: 640,
    yLine: geom.yLine,
    xCentro: geom.xCentro,
    yCentro: geom.yCentro,
    xBarritas: geom.xBarritas,
    corridorHalfWidth: geom.corridorHalfWidth,
    leftCorridorMinX: geom.leftCorridorMinX,
    leftCorridorMaxX: geom.leftCorridorMaxX,
    rightCorridorMinX: geom.rightCorridorMinX,
    rightCorridorMaxX: geom.rightCorridorMaxX,
    anchoMin: geom.anchoMin,
    areaMin: geom.areaMin,
    distEntreSurcosPX: geom.distEntreSurcosPX,
    boxes: [{ x: 100, y: 450, w: 40, h: 40, status: 'pending' }],
    contours: [],
    metrics: { ...EMPTY_METRICS },
    fps: 0,
  };
}

describe('CameraOverlay', () => {
  test('renders calibration guides', () => {
    const view = render(<CameraOverlay overlay={overlay('calibrate')} />);
    expect(view.toJSON()).toBeTruthy();
  });

  test('renders the counting tripwire overlay', () => {
    const view = render(<CameraOverlay overlay={overlay('count')} />);
    expect(view.toJSON()).toBeTruthy();
  });
});
