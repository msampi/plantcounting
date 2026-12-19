import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_PROFILE,
  type CalibrationValues,
  type UserProfile,
} from '../types/app';

const PROFILE_KEY = '@plantcensus/profile_v1';
const CALIBRATION_KEY = '@plantcensus/calibration_v1';

export async function loadSavedProfile(): Promise<UserProfile> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return { ...DEFAULT_PROFILE };
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  try {
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Non-fatal persistence failure
  }
}

export async function loadSavedCalibration(): Promise<CalibrationValues> {
  try {
    const raw = await AsyncStorage.getItem(CALIBRATION_KEY);
    if (!raw) {
      return { ...DEFAULT_CALIBRATION };
    }
    const parsed = JSON.parse(raw) as Partial<CalibrationValues>;
    return {
      distanceSlider:
        typeof parsed.distanceSlider === 'number'
          ? parsed.distanceSlider
          : DEFAULT_CALIBRATION.distanceSlider,
      readingAreaSlider:
        typeof parsed.readingAreaSlider === 'number'
          ? Math.min(100, Math.max(10, Math.round(parsed.readingAreaSlider)))
          : DEFAULT_CALIBRATION.readingAreaSlider,
      sizeSlider:
        typeof parsed.sizeSlider === 'number' ? parsed.sizeSlider : DEFAULT_CALIBRATION.sizeSlider,
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export async function saveCalibration(values: CalibrationValues): Promise<void> {
  try {
    await AsyncStorage.setItem(CALIBRATION_KEY, JSON.stringify(values));
  } catch {
    // Non-fatal persistence failure
  }
}
