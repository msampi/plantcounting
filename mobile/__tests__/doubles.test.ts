import { findDoubleSuspects } from '../src/utils/doubles';
import type { PlantRecord } from '../src/types/app';

const plant = (posPx: number, greenPx: number): PlantRecord => ({
  furrow: 'left',
  posPx,
  x: 0,
  y: 0,
  w: 10,
  h: 10,
  plants: 1,
  areaPx: greenPx,
  greenPx,
});

describe('experimental doubles by size', () => {
  test('flags a plant well above the median and leaves ordinary variation alone', () => {
    const plants = [
      plant(0, 80),
      plant(10, 90),
      plant(20, 85),
      plant(30, 95),
      plant(40, 88),
      plant(50, 92),
      plant(60, 200),
    ];
    const stats = findDoubleSuspects(plants, 1);
    expect(stats.suspects).toHaveLength(1);
    expect(stats.suspects[0].posPx).toBe(60);
  });

  test('does not flag anything when every plant is the same size', () => {
    const plants = [plant(0, 80), plant(10, 80), plant(20, 80), plant(30, 80)];
    expect(findDoubleSuspects(plants, 1).suspects).toHaveLength(0);
  });

  test('needs at least four plants', () => {
    const plants = [plant(0, 80), plant(10, 80), plant(20, 200)];
    expect(findDoubleSuspects(plants, 1).medianCm2).toBeNull();
  });
});
