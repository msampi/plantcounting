import { getUprightRotation } from '../src/engine/pdiOpenCV';

describe('getUprightRotation', () => {
  test('honors an explicit debug override on both platforms', () => {
    expect(getUprightRotation('portrait', '180deg', true)).toBe('180deg');
    expect(getUprightRotation('landscape-left', '0deg', false)).toBe('0deg');
  });

  test('maps iOS back-camera orientations to an upright buffer', () => {
    expect(getUprightRotation('landscape-right', 'auto', true)).toBe('90deg');
    expect(getUprightRotation('landscape-left', 'auto', true)).toBe('270deg');
    expect(getUprightRotation('portrait-upside-down', 'auto', true)).toBe('180deg');
    expect(getUprightRotation('portrait', 'auto', true)).toBe('0deg');
  });

  test('maps Android back-camera orientations to an upright buffer', () => {
    expect(getUprightRotation('landscape-left', 'auto', false)).toBe('90deg');
    expect(getUprightRotation('portrait', 'auto', false)).toBe('90deg');
    expect(getUprightRotation('landscape-right', 'auto', false)).toBe('270deg');
    expect(getUprightRotation('portrait-upside-down', 'auto', false)).toBe('180deg');
  });
});
