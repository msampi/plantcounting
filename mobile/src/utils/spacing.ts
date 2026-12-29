/**
 * Experimental plant-to-plant spacing. Distances are measured inside each furrow,
 * never between a plant and the one beside it in the other furrow.
 *
 * CV uses the sample standard deviation (n - 1). It needs at least two gaps.
 */
import type { PlantRecord } from '../types/app';

export interface SpacingStats {
  /** Mean gap in cm, or null when there is no gap to measure */
  averageCm: number | null;
  /** Sample coefficient of variation, in percent, or null with fewer than 2 gaps */
  cvPercent: number | null;
  gapCount: number;
}

export interface CountSpacing {
  all: SpacingStats;
  left: SpacingStats;
  right: SpacingStats;
}

const EMPTY: SpacingStats = { averageCm: null, cvPercent: null, gapCount: 0 };

function gapsCm(plants: PlantRecord[], furrow: PlantRecord['furrow'], cmPerPx: number): number[] {
  const sorted = plants
    .filter((plant) => plant.furrow === furrow)
    .slice()
    .sort((a, b) => a.posPx - b.posPx);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const gap = (sorted[i].posPx - sorted[i - 1].posPx) * cmPerPx;
    if (gap > 0) {
      gaps.push(gap);
    }
  }
  return gaps;
}

function statsOf(gaps: number[]): SpacingStats {
  if (gaps.length === 0) {
    return EMPTY;
  }
  const averageCm = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  if (gaps.length < 2 || averageCm <= 0) {
    return { averageCm, cvPercent: null, gapCount: gaps.length };
  }
  const variance =
    gaps.reduce((sum, gap) => sum + (gap - averageCm) * (gap - averageCm), 0) / (gaps.length - 1);
  return {
    averageCm,
    cvPercent: (Math.sqrt(variance) / averageCm) * 100,
    gapCount: gaps.length,
  };
}

export function computeSpacingStats(plants: PlantRecord[], cmPerPx: number): CountSpacing {
  if (!(cmPerPx > 0) || plants.length === 0) {
    return { all: EMPTY, left: EMPTY, right: EMPTY };
  }
  const left = gapsCm(plants, 'left', cmPerPx);
  const right = gapsCm(plants, 'right', cmPerPx);
  return {
    all: statsOf(left.concat(right)),
    left: statsOf(left),
    right: statsOf(right),
  };
}
