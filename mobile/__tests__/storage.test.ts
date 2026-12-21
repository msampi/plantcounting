import {
  loadSavedCalibration,
  loadSavedProfile,
  saveCalibration,
  saveProfile,
} from '../src/services/storage';
import { DEFAULT_CALIBRATION, DEFAULT_PROFILE } from '../src/types/app';
import { getAsyncStorageMemory } from './helpers';

describe('storage', () => {
  test('returns defaults when nothing is persisted', async () => {
    await expect(loadSavedProfile()).resolves.toEqual(DEFAULT_PROFILE);
    await expect(loadSavedCalibration()).resolves.toEqual(DEFAULT_CALIBRATION);
  });

  test('round-trips a validated profile', async () => {
    const profile = {
      ...DEFAULT_PROFILE,
      empresa: 'GYD',
      nombre: 'ANA PEREZ',
      campo: 'LA ESPERANZA',
      lote: '12',
      cultivo: 'corn' as const,
      unidades: 'hectares' as const,
      distEntreSurcosCM: '70',
    };

    await saveProfile(profile);
    await expect(loadSavedProfile()).resolves.toEqual(profile);
  });

  test('merges a partial saved profile onto defaults', async () => {
    getAsyncStorageMemory().set('@plantcensus/profile_v1', JSON.stringify({ empresa: 'ACME' }));

    await expect(loadSavedProfile()).resolves.toEqual({
      ...DEFAULT_PROFILE,
      empresa: 'ACME',
    });
  });

  test('falls back to defaults when stored JSON is corrupt', async () => {
    getAsyncStorageMemory().set('@plantcensus/profile_v1', '{not-json');
    getAsyncStorageMemory().set('@plantcensus/calibration_v1', '{not-json');

    await expect(loadSavedProfile()).resolves.toEqual(DEFAULT_PROFILE);
    await expect(loadSavedCalibration()).resolves.toEqual(DEFAULT_CALIBRATION);
  });

  test('clamps readingAreaSlider into 10..100 and keeps other calibration fields', async () => {
    await saveCalibration({
      distanceSlider: 42,
      readingAreaSlider: 4,
      sizeSlider: 1.5,
    });
    getAsyncStorageMemory().set(
      '@plantcensus/calibration_v1',
      JSON.stringify({ distanceSlider: 42, readingAreaSlider: 4, sizeSlider: 1.5 }),
    );

    await expect(loadSavedCalibration()).resolves.toEqual({
      distanceSlider: 42,
      readingAreaSlider: 10,
      sizeSlider: 1.5,
    });

    getAsyncStorageMemory().set(
      '@plantcensus/calibration_v1',
      JSON.stringify({ distanceSlider: 80, readingAreaSlider: 140, sizeSlider: 0.5 }),
    );
    await expect(loadSavedCalibration()).resolves.toEqual({
      distanceSlider: 80,
      readingAreaSlider: 100,
      sizeSlider: 0.5,
    });
  });
});
