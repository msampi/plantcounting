import { getUprightRotation } from '../src/engine/pdiOpenCV';

describe('getUprightRotation', () => {
  test('honors an explicit debug override on both platforms', () => {
    expect(getUprightRotation(640, 480, 'portrait', '180deg', true)).toBe('180deg');
    expect(getUprightRotation(640, 480, 'landscape-left', '0deg', false)).toBe('0deg');
  });

  test('maps iOS back-camera orientations to an upright buffer', () => {
    expect(getUprightRotation(1920, 1080, 'landscape-right', 'auto', true)).toBe('90deg');
    expect(getUprightRotation(1920, 1080, 'landscape-left', 'auto', true)).toBe('270deg');
    expect(getUprightRotation(1080, 1920, 'portrait-upside-down', 'auto', true)).toBe('180deg');
    expect(getUprightRotation(1080, 1920, 'portrait', 'auto', true)).toBe('0deg');
  });

  test('rotates Android landscape buffers 90deg CW regardless of the orientation flag', () => {
    expect(getUprightRotation(640, 480, 'landscape-left', 'auto', false)).toBe('90deg');
    expect(getUprightRotation(640, 480, 'landscape-right', 'auto', false)).toBe('90deg');
    expect(getUprightRotation(640, 480, 'portrait', 'auto', false)).toBe('90deg');
    expect(getUprightRotation(1920, 1080, 'portrait', 'auto', false)).toBe('90deg');
  });

  test('leaves already-portrait Android buffers unrotated', () => {
    expect(getUprightRotation(480, 640, 'portrait', 'auto', false)).toBe('0deg');
    expect(getUprightRotation(1080, 1920, 'landscape-right', 'auto', false)).toBe('0deg');
  });
});
