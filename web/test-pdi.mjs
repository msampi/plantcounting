import assert from 'node:assert/strict';
import { PDI, rgbToHsvInRange, nonMaxSuppressionFast } from './src/pdi.js';

// 1. Verify OpenCV HSV green segmentation
{
  // Pixel 0: pure green (0,255,0) -> H=60, S=255, V=255 -> IN RANGE [40..80]
  // Pixel 1: brown soil (80,60,40) -> OUT OF RANGE
  // Pixel 2: pure red (255,0,0) -> H=0 -> OUT OF RANGE
  // Pixel 3: yellow-green (120,220,40) -> H~47 -> IN RANGE
  const rgba = new Uint8ClampedArray([
    0, 255, 0, 255,
    80, 60, 40, 255,
    255, 0, 0, 255,
    120, 220, 40, 255,
  ]);
  const mask = rgbToHsvInRange(rgba, 4, 1, 40, 50, 50, 80, 255, 255);
  assert.deepEqual([...mask], [255, 0, 0, 255], 'HSV green mask should match OpenCV bounds');
}

// 2. Verify NMS removes overlapping boxes
{
  const boxes = [
    [100, 100, 50, 50],
    [102, 102, 48, 48],
    [300, 200, 50, 50],
  ];
  const kept = nonMaxSuppressionFast(boxes, 0.8);
  assert.equal(kept.length, 2, 'NMS should keep 2 non-overlapping boxes');
}

// 3. End-to-end tripwire counting test on synthetic 480x640 frames
{
  const W = 480;
  const H = 640;
  const pdi = new PDI(W, H, { distEntreSurcosCM: 53, distBarras: 0.5, areaBlob: 1.0 });

  // Helper to render RGBA frame with soil + green circular plants
  function makeFrame(plantPositions) {
    const buf = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H * 4; i += 4) {
      buf[i] = 60;
      buf[i + 1] = 45;
      buf[i + 2] = 35;
      buf[i + 3] = 255;
    }
    for (const { cx, cy, r } of plantPositions) {
      const r2 = r * r;
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(H - 1, Math.ceil(cy + r));
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(W - 1, Math.ceil(cx + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy <= r2) {
            const p = (y * W + x) * 4;
            buf[p] = 55;
            buf[p + 1] = 185;
            buf[p + 2] = 50;
          }
        }
      }
    }
    return buf;
  }

  // Calibration check on 2 plants
  const calRes = pdi.calibrar(
    makeFrame([
      { cx: 120, cy: 200, r: 22 },
      { cx: 360, cy: 320, r: 22 },
    ]),
    W,
    H
  );
  assert.equal(calRes.blobs.length, 2, 'Calibrar should detect both plant blobs');

  // 6 plants (3 per furrow) moving top -> bottom across yLine = 480
  const plants = [
    { cx: 120, cy: 80, r: 22 },
    { cx: 360, cy: 130, r: 22 },
    { cx: 120, cy: 220, r: 22 },
    { cx: 360, cy: 270, r: 22 },
    { cx: 120, cy: 360, r: 22 },
    { cx: 360, cy: 410, r: 22 },
  ];

  // Simulate 45 frames stepping +12px per frame (plants move from above yLine=480 to below)
  for (let f = 0; f < 45; f++) {
    const visible = plants
      .map((p) => ({ ...p, cy: p.cy + f * 12 }))
      .filter((p) => p.cy > -30 && p.cy < H + 30);
    pdi.contar(makeFrame(visible), W, H, f / 30);
  }

  assert.equal(pdi.countTotal, 6, `Expected exactly 6 plants counted, got ${pdi.countTotal}`);
  assert.ok(pdi.totalM > 0, `Expected positive meters traveled, got ${pdi.totalM}`);
  assert.ok(pdi.cantidad_total_xhect > 0, `Expected positive plants/ha, got ${pdi.cantidad_total_xhect}`);

  console.log('ALL TESTS PASSED:', {
    countTotal: pdi.countTotal,
    totalM: Number(pdi.totalM.toFixed(3)),
    plantsPerHa: Math.round(pdi.cantidad_total_xhect),
    plantsPerM2: Number(pdi.densidadM2.toFixed(2)),
  });
}
