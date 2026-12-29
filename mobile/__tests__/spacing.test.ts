import { computeSpacingStats } from '../src/utils/spacing';
import type { PlantRecord } from '../src/types/app';

const plant = (furrow: PlantRecord['furrow'], posPx: number): PlantRecord => ({
  furrow,
  posPx,
  x: 0,
  y: 0,
  w: 10,
  h: 10,
  plants: 1,
  areaPx: 0,
  greenPx: 0,
});

describe('experimental spacing', () => {
  test('averages gaps inside each furrow and ignores the gap across furrows', () => {
    // 1 px = 1 cm. Left gaps 30 and 50, right gap 40. The 5 cm offset between rows is not a gap.
    const stats = computeSpacingStats(
      [plant('left', 0), plant('right', 5), plant('left', 30), plant('right', 45), plant('left', 80)],
      1,
    );

    expect(stats.left.averageCm).toBeCloseTo(40, 8);
    expect(stats.right.averageCm).toBeCloseTo(40, 8);
    expect(stats.all.averageCm).toBeCloseTo(40, 8);
    expect(stats.all.gapCount).toBe(3);
    expect(stats.left.cvPercent).toBeCloseTo((Math.sqrt(200) / 40) * 100, 6);
  });

  test('returns no CV when a furrow has a single gap', () => {
    const stats = computeSpacingStats([plant('left', 0), plant('left', 52)], 1);
    expect(stats.all.averageCm).toBe(52);
    expect(stats.all.cvPercent).toBeNull();
  });

  test('returns nothing without a scale or without plants', () => {
    expect(computeSpacingStats([plant('left', 0), plant('left', 10)], 0).all.averageCm).toBeNull();
    expect(computeSpacingStats([], 0.2).all.gapCount).toBe(0);
  });
});
