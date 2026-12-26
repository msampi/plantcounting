import {
  computeCalibrationGeometry,
  computeFinalMetrics,
  createTrackerState,
  isCentroidInReadingArea,
  nonMaxSuppressionFast,
  passesPlantSizeFilter,
  resetTrackerState,
  stepTripwireTracker,
  type RawBox,
} from '../src/engine/pdiMath';

describe('Reading area corridors & plant size filter (pdiMath)', () => {
  test('uses the entered furrow spacing in cm for the px-to-meter scale, not the bar positions', () => {
    const at53 = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const at70 = computeCalibrationGeometry(480, 640, 0.5, 1.0, 70, 0.6);

    expect(at70.distEntreSurcosPX).toBe(at53.distEntreSurcosPX);
    expect(at70.xBarritas).toBe(at53.xBarritas);
    expect(at70.escalaPXaM).toBeCloseTo(at53.escalaPXaM * (70 / 53), 8);
    expect(at70.escalaPXaM).toBeCloseTo(70 / at70.distEntreSurcosPX / 100, 8);
  });

  test('computes symmetric non-overlapping corridors and size thresholds', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);

    expect(geom.xCentro).toBe(240);
    expect(geom.xBarritas).toBe(120);
    expect(geom.corridorHalfWidth).toBe(72);
    expect(geom.leftCorridorMinX).toBe(48);
    expect(geom.leftCorridorMaxX).toBe(192);
    expect(geom.rightCorridorMinX).toBe(288);
    expect(geom.rightCorridorMaxX).toBe(432);
    expect(geom.anchoROImean).toBe(60);
    expect(geom.anchoMin).toBe(30);
    expect(geom.areaMin).toBe(225);
  });

  test('clamps corridors within frame bounds when furrows are near edges', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.85, 1.0, 53, 0.6);

    expect(geom.leftCorridorMinX).toBe(0);
    expect(geom.leftCorridorMaxX).toBeLessThanOrEqual(geom.xCentro);
    expect(geom.rightCorridorMinX).toBeGreaterThanOrEqual(geom.xCentro);
    expect(geom.rightCorridorMaxX).toBe(480);
  });

  test('covers full width without overlap at 100% reading area when distanceSlider is 50', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 1.0);

    expect(geom.leftCorridorMinX).toBe(0);
    expect(geom.leftCorridorMaxX).toBe(240);
    expect(geom.rightCorridorMinX).toBe(240);
    expect(geom.rightCorridorMaxX).toBe(480);
  });

  test('passesPlantSizeFilter is orientation-independent, rejects thin noise, and has no upper cap', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);

    // Vertically-oriented narrow seedling (w=18 < anchoMin=30, but h=36 >= 30 and solid area)
    expect(passesPlantSizeFilter(18, 36, 380, geom)).toBe(true);
    // Horizontally-oriented seedling
    expect(passesPlantSizeFilter(36, 18, 380, geom)).toBe(true);
    // Large plant wider than legacy 4 * anchoMin (120px) must NOT disappear
    expect(passesPlantSizeFilter(160, 90, 8000, geom)).toBe(true);
    // Thin noise sliver (long enough in 1 axis, too small area)
    expect(passesPlantSizeFilter(34, 4, 90, geom)).toBe(false);
    // Tiny speck below anchoMin in both axes
    expect(passesPlantSizeFilter(15, 15, 225, geom)).toBe(false);
  });

  test('accepts furrow plants (including protruding leaves) and rejects inter-row weeds', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);

    // Plant centered on left furrow whose leaves extend well past leftCorridorMaxX (192)
    const protrudingPlant: RawBox = [100, 300, 120, 40]; // cx = 160 (inside [48..192])
    expect(isCentroidInReadingArea(Math.trunc(protrudingPlant[0] + protrudingPlant[2] / 2), geom)).toBe(true);

    // Green weed in the middle of the inter-row (cx = 240)
    expect(isCentroidInReadingArea(240, geom)).toBe(false);
    // Neighboring 3rd/4th furrow leaves on far edges
    expect(isCentroidInReadingArea(20, geom)).toBe(false);
    expect(isCentroidInReadingArea(460, geom)).toBe(false);
  });
});

describe('Persistent 1-to-1 tripwire tracker (pdiMath)', () => {
  test('ignores inter-row weed crossing yLine and counts protruding furrow plant intact', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    const frame1: RawBox[] = [
      [110, 440, 110, 36], // cx = 165 (in left corridor), x2 = 220 (sticks out past 192), cy = 458
      [220, 440, 40, 36], // cx = 240 (center weed), cy = 458
    ];
    const boxes1 = stepTripwireTracker(state, frame1, geom, 53);
    expect(boxes1).toHaveLength(1);
    expect(boxes1[0]).toEqual({ x: 110, y: 440, w: 110, h: 36, status: 'pending' });
    expect(state.countTotal).toBe(0);

    const frame2: RawBox[] = [
      [110, 470, 110, 36], // cx = 165, cy = 488 >= 480
      [220, 470, 40, 36], // cx = 240 (ignored weed)
    ];
    const boxes2 = stepTripwireTracker(state, frame2, geom, 53);
    expect(boxes2).toHaveLength(1);
    expect(boxes2[0]).toEqual({ x: 110, y: 470, w: 110, h: 36, status: 'counted' });
    expect(state.countTotal).toBe(1);
  });

  test('never double-counts a plant jittering back and forth across yLine', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    // Frame 1: above yLine (cy = 472)
    stepTripwireTracker(state, [[100, 452, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(0);

    // Frame 2: crosses yLine (cy = 482 >= 480) -> counts 1
    stepTripwireTracker(state, [[100, 462, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(1);

    // Frame 3: hand jitter bounces centroid back above yLine (cy = 476 < 480)
    const boxesJitter = stepTripwireTracker(state, [[100, 456, 40, 40]], geom, 53);
    expect(boxesJitter[0].status).toBe('counted');
    expect(state.countTotal).toBe(1);

    // Frame 4: crosses yLine again (cy = 486 >= 480) -> must stay 1
    stepTripwireTracker(state, [[100, 466, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(1);
  });

  test('never double-counts when a single plant splits into 2 blobs right at yLine', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    // Frame 1: 1 plant above yLine (cx = 120, cy = 465)
    stepTripwireTracker(state, [[100, 445, 40, 40]], geom, 53);

    // Frame 2: splits into 2 contours below yLine; 1-to-1 match counts only once,
    // and the newly spawned fragment below yLine starts already marked as counted
    stepTripwireTracker(
      state,
      [
        [95, 470, 30, 30], // cx = 110, cy = 485
        [120, 472, 30, 30], // cx = 135, cy = 487
      ],
      geom,
      53,
    );
    expect(state.countTotal).toBe(1);
  });

  test('survives a 1-frame dropout without double-counting when plant reappears', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    // Frame 1: above yLine
    stepTripwireTracker(state, [[100, 450, 40, 40]], geom, 53);
    // Frame 2: crosses yLine -> count = 1
    stepTripwireTracker(state, [[100, 468, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(1);

    // Frame 3: momentary shadow hides the blob
    stepTripwireTracker(state, [], geom, 53);
    // Frame 4: reappears slightly above yLine, then moves below again
    stepTripwireTracker(state, [[100, 458, 40, 40]], geom, 53);
    stepTripwireTracker(state, [[100, 472, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(1);
  });

  test('respects splitMergedPlants toggle (1:1 by default, multi-plant when enabled)', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    // Tall plant (h = 130px > 2 * anchoROImean = 120px)

    const stateDefault = createTrackerState();
    stepTripwireTracker(stateDefault, [[100, 400, 50, 130]], geom, 53, false); // cy = 465
    stepTripwireTracker(stateDefault, [[100, 425, 50, 130]], geom, 53, false); // cy = 490
    expect(stateDefault.countTotal).toBe(1);

    const stateSplit = createTrackerState();
    stepTripwireTracker(stateSplit, [[100, 400, 50, 130]], geom, 53, true); // cy = 465
    stepTripwireTracker(stateSplit, [[100, 425, 50, 130]], geom, 53, true); // cy = 490
    expect(stateSplit.countTotal).toBe(2);
  });
});

describe('Walked distance visual odometry (pdiMath)', () => {
  const leftPlant = (y: number): RawBox => [100, y, 40, 40]; // cx = 120
  const rightPlant = (y: number): RawBox => [320, y, 40, 40]; // cx = 340

  test('does not add meters on the first frame or with a single tracked plant', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    stepTripwireTracker(state, [leftPlant(300), rightPlant(300)], geom, 53);
    expect(state.totalM).toBe(0);

    const single = createTrackerState();
    stepTripwireTracker(single, [leftPlant(300)], geom, 53);
    stepTripwireTracker(single, [leftPlant(312)], geom, 53);
    expect(single.totalM).toBe(0);
  });

  test('sums median downward pixel travel converted with the calibration scale', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();
    const dy = 12;

    stepTripwireTracker(state, [leftPlant(280), rightPlant(280)], geom, 53);
    stepTripwireTracker(state, [leftPlant(280 + dy), rightPlant(280 + dy)], geom, 53);
    stepTripwireTracker(state, [leftPlant(280 + 2 * dy), rightPlant(280 + 2 * dy)], geom, 53);
    stepTripwireTracker(state, [leftPlant(280 + 3 * dy), rightPlant(280 + 3 * dy)], geom, 53);

    expect(state.countTotal).toBe(0);
    expect(state.totalM).toBeCloseTo(3 * dy * geom.escalaPXaM, 8);
  });

  test('uses plant motion, not the gap to the next plant, when a blob crosses yLine', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    // Two plants far apart: old gap method would add the large gap on the crossing.
    stepTripwireTracker(state, [leftPlant(450), rightPlant(300)], geom, 53); // cy 470 / 320
    stepTripwireTracker(state, [leftPlant(470), rightPlant(320)], geom, 53); // cy 490 / 340

    expect(state.countTotal).toBe(1);
    expect(state.totalM).toBeCloseTo(20 * geom.escalaPXaM, 8);
    expect(state.totalM).toBeLessThan(100 * geom.escalaPXaM);
  });

  test('ignores sub-threshold jitter and does not invent travel without matches', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();

    stepTripwireTracker(state, [leftPlant(300), rightPlant(300)], geom, 53);
    stepTripwireTracker(state, [leftPlant(301), rightPlant(301)], geom, 53);
    expect(state.totalM).toBe(0);

    stepTripwireTracker(state, [], geom, 53);
    expect(state.totalM).toBe(0);
  });
});

describe('Final agronomic metrics (pdiMath)', () => {
  test('returns zeros when no meters were walked or furrow spacing is invalid', () => {
    expect(computeFinalMetrics(12, 0, 53)).toEqual({
      countTotal: 12,
      totalM: 0,
      cantidadTotalXHect: 0,
      densidadM2: 0,
      densidadAcre: 0,
    });
    expect(computeFinalMetrics(12, 10, 0).cantidadTotalXHect).toBe(0);
  });

  test('plants/ha changes with the plot furrow spacing in cm', () => {
    const at53 = computeFinalMetrics(100, 50, 53);
    const at70 = computeFinalMetrics(100, 50, 70);

    expect(at70.cantidadTotalXHect).toBeCloseTo((10000 * (100 / (50 * 2))) / 0.7, 8);
    expect(at70.cantidadTotalXHect).not.toBeCloseTo(at53.cantidadTotalXHect, 8);
  });

  test('converts count and walked meters into plants/ha, plants/m² and plants/acre', () => {
    const metrics = computeFinalMetrics(100, 50, 53);

    expect(metrics.countTotal).toBe(100);
    expect(metrics.totalM).toBe(50);
    expect(metrics.cantidadTotalXHect).toBeCloseTo((10000 * (100 / (50 * 2))) / 0.53, 8);
    expect(metrics.densidadM2).toBeCloseTo(metrics.cantidadTotalXHect / 10000, 8);
    expect(metrics.densidadAcre).toBeCloseTo(metrics.cantidadTotalXHect / 2.47105, 8);
  });

  test('writes density onto tracker state after a counted crossing with travel', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();
    const leftPlant = (y: number): RawBox => [100, y, 40, 40];
    const rightPlant = (y: number): RawBox => [320, y, 40, 40];

    stepTripwireTracker(state, [leftPlant(450), rightPlant(300)], geom, 53);
    stepTripwireTracker(state, [leftPlant(470), rightPlant(320)], geom, 53);

    expect(state.countTotal).toBe(1);
    expect(state.totalM).toBeGreaterThan(0);
    expect(state.cantidadTotalXHect).toBeGreaterThan(0);
    expect(state.densidadM2).toBeCloseTo(state.cantidadTotalXHect / 10000, 8);
    expect(state.densidadAcre).toBeCloseTo(state.cantidadTotalXHect / 2.47105, 8);
  });
});

describe('NMS and tracker reset (pdiMath)', () => {
  test('nonMaxSuppressionFast drops heavily overlapping boxes and keeps distant ones', () => {
    const kept = nonMaxSuppressionFast(
      [
        [100, 100, 50, 50],
        [102, 102, 48, 48],
        [300, 200, 50, 50],
      ],
      0.8,
    );

    expect(kept).toHaveLength(2);
    expect(kept).toEqual(
      expect.arrayContaining([
        [102, 102, 48, 48],
        [300, 200, 50, 50],
      ]),
    );
  });

  test('resetTrackerState clears counts, tracks and odometry', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53, 0.6);
    const state = createTrackerState();
    stepTripwireTracker(state, [[100, 450, 40, 40], [320, 300, 40, 40]], geom, 53);
    stepTripwireTracker(state, [[100, 470, 40, 40], [320, 320, 40, 40]], geom, 53);
    expect(state.countTotal).toBe(1);

    resetTrackerState(state);

    expect(state).toMatchObject({
      doInitialize: true,
      bboxesOld: [],
      tracks: [],
      nextTrackId: 1,
      countTotal: 0,
      totalM: 0,
      cantidadTotalXHect: 0,
      densidadM2: 0,
      densidadAcre: 0,
    });
  });
});
