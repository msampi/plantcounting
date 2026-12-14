import {
  computeCalibrationGeometry,
  computeFinalMetrics,
  createTrackerState,
  nonMaxSuppressionFast,
  resetTrackerState,
  stepTripwireTracker,
} from '../src/engine/pdiMath';

describe('pdiMath - exact legacy PDI parity', () => {
  test('computeCalibrationGeometry matches legacy pdi.pyc formulas', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53);

    expect(geom.xCentro).toBe(240);
    expect(geom.yCentro).toBe(320);
    // xBarritas = int(240 * 0.5) = 120
    expect(geom.xBarritas).toBe(120);
    // distEntreSurcosPX = 2 * 120 = 240
    expect(geom.distEntreSurcosPX).toBe(240);
    // anchoMin = int((40 * (1.0 + 0.5)) / 2) = 30
    expect(geom.anchoMin).toBe(30);
    // escalaPXaM = 53 / 240 / 100
    expect(geom.escalaPXaM).toBeCloseTo(53 / 240 / 100, 6);
    // yLine = int(640 * 0.75) = 480
    expect(geom.yLine).toBe(480);
  });

  test('nonMaxSuppressionFast suppresses strongly overlapping boxes and keeps disjoint ones', () => {
    const boxes: [number, number, number, number][] = [
      [10, 10, 50, 50],
      [11, 11, 49, 49], // >90% overlap
      [200, 200, 40, 40], // disjoint
    ];
    const kept = nonMaxSuppressionFast(boxes, 0.9);
    expect(kept).toHaveLength(2);
    expect(kept).toContainEqual([200, 200, 40, 40]);
  });

  test('computeFinalMetrics matches legacy CalculoFinal', () => {
    const m = computeFinalMetrics(100, 10, 50);
    expect(m.cantidadTotalXHect).toBeCloseTo(100000, 4);
    expect(m.densidadM2).toBeCloseTo(10, 4);
    expect(m.densidadAcre).toBeCloseTo(100000 / 2.47105, 2);

    const zero = computeFinalMetrics(0, 0, 53);
    expect(zero.cantidadTotalXHect).toBe(0);
    expect(zero.densidadM2).toBe(0);
    expect(zero.densidadAcre).toBe(0);
  });

  test('stepTripwireTracker counts plant crossing yLine and accumulates distance', () => {
    const geom = computeCalibrationGeometry(480, 640, 0.5, 1.0, 53);
    const tracker = createTrackerState();
    const factorPersp = 1 - (0.3 * geom.distEntreSurcosPX) / geom.width;

    // Frame 1: initialize with 1 plant above yLine (center y = 460 -> distBlob = 20)
    const frame1 = stepTripwireTracker(tracker, [[100, 450, 20, 20]], geom, 53);
    expect(tracker.doInitialize).toBe(false);
    expect(tracker.countTotal).toBe(0);
    expect(frame1).toHaveLength(1);
    expect(frame1[0].status).toBe('pending');
    expect(tracker.totalM).toBeCloseTo((20 * geom.escalaPXaM) / factorPersp, 6);

    // Frame 2: first plant moves downward across yLine = 480 (cy=490) + second plant above yLine (cy=430)
    const frame2 = stepTripwireTracker(
      tracker,
      [
        [100, 480, 20, 20],
        [100, 420, 20, 20],
      ],
      geom,
      53,
    );
    // cantPlantas = int(20 / (3.5 * 30)) + 1 = 1
    expect(tracker.countTotal).toBe(1);
    // totalM = initial 20px + nextBlob 50px = 70px scaled
    expect(tracker.totalM).toBeCloseTo((70 * geom.escalaPXaM) / factorPersp, 6);
    expect(tracker.cantidadTotalXHect).toBeGreaterThan(0);
    expect(frame2.some((b) => b.status === 'counted')).toBe(true);

    // Frame 3: counted plant stays below yLine (cy=510) -> should NOT double-count
    stepTripwireTracker(tracker, [[100, 500, 20, 20]], geom, 53);
    expect(tracker.countTotal).toBe(1);

    // Reset clears tracker cleanly
    resetTrackerState(tracker);
    expect(tracker.doInitialize).toBe(true);
    expect(tracker.countTotal).toBe(0);
    expect(tracker.totalM).toBe(0);
    expect(tracker.bboxesOld).toEqual([]);
  });
});
