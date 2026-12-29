/**
 * Experimental guess of two plants seen as one blob.
 * A plant is flagged when its green area is more than 2 sample deviations
 * above the median green area of that same count. Small plants from deeper
 * seed stay unflagged: they pull the median down, they are not treated as gaps.
 */
import type { PlantRecord } from '../types/app';

export interface DoubleSuspect {
  furrow: PlantRecord['furrow'];
  posPx: number;
  greenPx: number;
}

export interface DoubleStats {
  /** Median green area in cm², or null when there are too few plants */
  medianCm2: number | null;
  sdCm2: number | null;
  suspects: DoubleSuspect[];
}

const EMPTY: DoubleStats = { medianCm2: null, sdCm2: null, suspects: [] };

function medianOf(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.trunc(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function plantKey(plant: Pick<PlantRecord, 'furrow' | 'posPx'>): string {
  return `${plant.furrow}:${plant.posPx}`;
}

export function findDoubleSuspects(plants: PlantRecord[], cmPerPx: number): DoubleStats {
  if (!(cmPerPx > 0) || plants.length < 4) {
    return EMPTY;
  }
  const areas = plants.map((plant) => plant.greenPx);
  const medianPx = medianOf(areas);
  const mean = areas.reduce((sum, area) => sum + area, 0) / areas.length;
  const variance =
    areas.reduce((sum, area) => sum + (area - mean) * (area - mean), 0) / (areas.length - 1);
  const sdPx = Math.sqrt(variance);
  const scale = cmPerPx * cmPerPx;
  if (!(sdPx > 0)) {
    return { medianCm2: medianPx * scale, sdCm2: 0, suspects: [] };
  }
  const limit = medianPx + 2 * sdPx;
  return {
    medianCm2: medianPx * scale,
    sdCm2: sdPx * scale,
    suspects: plants
      .filter((plant) => plant.greenPx > limit)
      .map((plant) => ({ furrow: plant.furrow, posPx: plant.posPx, greenPx: plant.greenPx })),
  };
}
