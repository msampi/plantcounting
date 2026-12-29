/**
 * Pure TypeScript / Worklet-safe tracking, NMS, calibration geometry,
 * and agronomic calculation math.
 *
 * Improvements over legacy `pdi.pyc`:
 * - Left/right furrow reading corridors (centroid-filtered so protruding leaves stay intact).
 * - Orientation-independent plant size filter (`max(w, h) >= anchoMin` and `area >= areaMin`),
 *   used identically in both Calibrate and Count modes with no asymmetric upper cap.
 * - Persistent 1-to-1 track matching with per-furrow gating, missed-frame tolerance, and a
 *   one-shot `counted` flag to eliminate jitter and split-blob double counts.
 * - Walked distance from visual odometry: typical downward pixel travel of matched plants,
 *   converted with the calibration px→m scale. Independent of plant spacing. Works with a
 *   single visible plant, and bridges stretches without plants using the last walking speed.
 * - Self-calibrated scale: travel is kept in pixels and converted with the spacing actually seen
 *   between both furrows, so the hand-placed bars only set the scale until that is known.
 */
import type { BoundingBox, CountMetrics, PlantRecord } from '../types/app';

export type RawBox = [number, number, number, number]; // [x, y, w, h]

export interface TrackedPlant {
  id: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
  w: number;
  h: number;
  furrow: 'left' | 'right';
  counted: boolean;
  missedFrames: number;
  /** Odometer reading (`odoPx`) when this plant was last seen */
  seenAtPx: number;
}

export interface TrackerState {
  doInitialize: boolean;
  bboxesOld: RawBox[];
  tracks: TrackedPlant[];
  nextTrackId: number;
  countTotal: number;
  totalM: number;
  cantidadTotalXHect: number;
  densidadM2: number;
  densidadAcre: number;
  superficieM2: number;
  /** Signed camera position along the furrow (px) */
  odoPx: number;
  /** Farthest `odoPx` already converted into `totalM`; swaying back never adds meters */
  maxOdoPx: number;
  /** Smoothed walking speed (px/frame) */
  speedPx: number;
  /** Consecutive frames in which travel could not be measured */
  blindFrames: number;
  /** Part of `maxOdoPx` that was estimated from `speedPx` */
  estimatedPx: number;
  /** Histograms of the furrow separation seen per frame: whole image, upper and lower half */
  sepAll: number[];
  sepTop: number[];
  sepBottom: number[];
  /** Meters per pixel in use: measured from the furrows, or from the bars until available */
  scaleMPerPx: number;
  plants: PlantRecord[];
}

export interface GeometryParams {
  width: number;
  height: number;
  xCentro: number;
  yCentro: number;
  xBarritas: number;
  corridorHalfWidth: number;
  leftCorridorMinX: number;
  leftCorridorMaxX: number;
  rightCorridorMinX: number;
  rightCorridorMaxX: number;
  /** Side of the outer blue reference square (typical single plant size in px) */
  anchoROImean: number;
  /** Side of the inner dashed blue square (minimum accepted major dimension = half plant size) */
  anchoMin: number;
  /** Minimum contour area (px²) derived from anchoMin to filter thin noise slivers */
  areaMin: number;
  distEntreSurcosPX: number;
  escalaPXaM: number;
  yLine: number;
}

export const PDI_LEGACY_CONSTANTS = {
  PROCESS_WIDTH: 480,
  PROCESS_HEIGHT: 640,
  ALTURA: 0.75,
  MIN_DIST: 100,
  MAX_MISSED_FRAMES: 3,
  ANCHO_MIN_INI: 40,
  CANT_SURCOS_VISIBLES: 2,
  NMS_OVERLAP_THRESH: 0.9,
  ODOMETRY_MIN_DY: 1.5,
  /** A plant jumping back more than this in one step (px) is a mismatch, not camera motion */
  ODOMETRY_MAX_BACK: 30,
  /** Plants whose travel is within this distance (px) of the median are averaged */
  ODOMETRY_INLIER_PX: 3,
  ODOMETRY_SPEED_SMOOTHING: 0.2,
  /** Longest stretch without plants that may be estimated, in frame heights */
  ODOMETRY_MAX_BLIND_SCREENS: 2,
  /** Histogram bins per pixel of furrow separation */
  SEPARATION_BINS_PER_PX: 2,
  /** Frames showing both furrows needed before trusting the measured separation */
  SEPARATION_MIN_FRAMES: 15,
  /** Boxes this close to the frame border (px) are treated as cut off by it */
  EDGE_MARGIN: 2,
} as const;

export function createTrackerState(): TrackerState {
  'worklet';
  return {
    doInitialize: true,
    bboxesOld: [],
    tracks: [],
    nextTrackId: 1,
    countTotal: 0,
    totalM: 0,
    cantidadTotalXHect: 0,
    densidadM2: 0,
    densidadAcre: 0,
    superficieM2: 0,
    odoPx: 0,
    maxOdoPx: 0,
    speedPx: 0,
    blindFrames: 0,
    estimatedPx: 0,
    sepAll: [],
    sepTop: [],
    sepBottom: [],
    scaleMPerPx: 0,
    plants: [],
  };
}

export function resetTrackerState(state: TrackerState): void {
  'worklet';
  state.doInitialize = true;
  state.bboxesOld = [];
  state.tracks = [];
  state.nextTrackId = 1;
  state.countTotal = 0;
  state.totalM = 0;
  state.cantidadTotalXHect = 0;
  state.densidadM2 = 0;
  state.densidadAcre = 0;
  state.superficieM2 = 0;
  state.odoPx = 0;
  state.maxOdoPx = 0;
  state.speedPx = 0;
  state.blindFrames = 0;
  state.estimatedPx = 0;
  state.sepAll = [];
  state.sepTop = [];
  state.sepBottom = [];
  state.scaleMPerPx = 0;
  state.plants = [];
}

/**
 * Calibration geometry for both `Calibrar` and `Contar`, extended with left/right furrow
 * reading corridors and orientation-independent area minimum.
 * - `distBarrasNormalized`: 0.01..1.0 (furrow spacing slider)
 * - `areaBlob`: 0.25..3.0 (typical plant size slider -> blue square side = `anchoROImean`)
 * - `readingAreaNormalized`: 0.1..1.0 (each corridor half-width as a fraction of `xBarritas`)
 */
export function computeCalibrationGeometry(
  width: number,
  height: number,
  distBarrasNormalized: number,
  areaBlob: number,
  distEntreSurcosCM: number,
  readingAreaNormalized: number = 0.6,
): GeometryParams {
  'worklet';
  const xCentro = Math.trunc(width / 2.0);
  const yCentro = Math.trunc(height / 2.0);
  const xBarritas = Math.trunc(xCentro * distBarrasNormalized);
  const clampedArea =
    readingAreaNormalized < 0.1 ? 0.1 : readingAreaNormalized > 1 ? 1 : readingAreaNormalized;
  const corridorHalfWidth =
    xBarritas > 0 ? Math.min(xBarritas, Math.max(1, Math.trunc(xBarritas * clampedArea))) : 0;
  const leftX = xCentro - xBarritas;
  const rightX = xCentro + xBarritas;
  const leftCorridorMinX = Math.max(0, leftX - corridorHalfWidth);
  const leftCorridorMaxX = Math.min(xCentro, leftX + corridorHalfWidth);
  const rightCorridorMinX = Math.max(xCentro, rightX - corridorHalfWidth);
  const rightCorridorMaxX = Math.min(width, rightX + corridorHalfWidth);

  const anchoROImean = Math.trunc(PDI_LEGACY_CONSTANTS.ANCHO_MIN_INI * (areaBlob + 0.5));
  const anchoMin = Math.max(
    1,
    Math.trunc((PDI_LEGACY_CONSTANTS.ANCHO_MIN_INI * (areaBlob + 0.5)) / 2),
  );
  // Require at least 25% fill of the minimum square (`anchoMin x anchoMin`) to reject thin noise slivers
  const areaMin = Math.max(16, Math.trunc(anchoMin * anchoMin * 0.25));
  const distEntreSurcosPX = 2 * xBarritas;
  const escalaPXaM =
    xBarritas === 0 ? distEntreSurcosCM / 1 / 100 : distEntreSurcosCM / distEntreSurcosPX / 100;
  const yLine = Math.trunc(height * PDI_LEGACY_CONSTANTS.ALTURA);

  return {
    width,
    height,
    xCentro,
    yCentro,
    xBarritas,
    corridorHalfWidth,
    leftCorridorMinX,
    leftCorridorMaxX,
    rightCorridorMinX,
    rightCorridorMaxX,
    anchoROImean,
    anchoMin,
    areaMin,
    distEntreSurcosPX,
    escalaPXaM,
    yLine,
  };
}

/**
 * Orientation-independent size check used identically in both Calibrate and Count modes:
 * - Major dimension (`max(w, h)`) must be at least `anchoMin` (inner dashed blue square).
 * - Contour area must be at least `areaMin` to reject 1–2px wide slivers.
 * - No upper cap so large plants are never hidden during calibration.
 */
export function passesPlantSizeFilter(
  w: number,
  h: number,
  contourArea: number,
  geom: GeometryParams,
): boolean {
  'worklet';
  const maxDim = w > h ? w : h;
  return maxDim >= geom.anchoMin && contourArea >= geom.areaMin;
}

/**
 * Returns true if a blob's horizontal centroid `cx` falls inside either the left or right
 * furrow reading corridor. Filtering by centroid (rather than clipping pixels before
 * `findContours`) keeps crop plants intact even when leaves extend past the dashed lines,
 * while ignoring inter-row weeds and outer-edge furrows.
 */
export function isCentroidInReadingArea(cx: number, geom: GeometryParams): boolean {
  'worklet';
  return (
    (cx >= geom.leftCorridorMinX && cx <= geom.leftCorridorMaxX) ||
    (cx >= geom.rightCorridorMinX && cx <= geom.rightCorridorMaxX)
  );
}

/**
 * Exact port of `PDI.non_max_suppression_fast(boxes, overlapThresh)`.
 */
export function nonMaxSuppressionFast(boxes: RawBox[], overlapThresh: number): RawBox[] {
  'worklet';
  if (boxes.length === 0) {
    return [];
  }

  const n = boxes.length;
  const x1: number[] = [];
  const y1: number[] = [];
  const x2: number[] = [];
  const y2: number[] = [];
  const area: number[] = [];
  const idxs: number[] = [];

  for (let i = 0; i < n; i++) {
    const b = boxes[i];
    const bx1 = b[0];
    const by1 = b[1];
    const bx2 = b[0] + b[2];
    const by2 = b[1] + b[3];
    x1.push(bx1);
    y1.push(by1);
    x2.push(bx2);
    y2.push(by2);
    area.push((bx2 - bx1 + 1) * (by2 - by1 + 1));
    idxs.push(i);
  }

  idxs.sort((a, b) => y2[a] - y2[b]);

  const pick: number[] = [];
  let active = idxs;

  while (active.length > 0) {
    const last = active.length - 1;
    const i = active[last];
    pick.push(i);

    const nextActive: number[] = [];
    for (let k = 0; k < last; k++) {
      const j = active[k];
      const xx1 = x1[i] > x1[j] ? x1[i] : x1[j];
      const yy1 = y1[i] > y1[j] ? y1[i] : y1[j];
      const xx2 = x2[i] < x2[j] ? x2[i] : x2[j];
      const yy2 = y2[i] < y2[j] ? y2[i] : y2[j];
      const w = xx2 - xx1 + 1 > 0 ? xx2 - xx1 + 1 : 0;
      const h = yy2 - yy1 + 1 > 0 ? yy2 - yy1 + 1 : 0;
      const overlap = (w * h) / area[j];
      if (overlap <= overlapThresh) {
        nextActive.push(j);
      }
    }
    active = nextActive;
  }

  const out: RawBox[] = [];
  for (let k = 0; k < pick.length; k++) {
    const b = boxes[pick[k]];
    out.push([Math.trunc(b[0]), Math.trunc(b[1]), Math.trunc(b[2]), Math.trunc(b[3])]);
  }
  return out;
}

/**
 * Exact port of `PDI.CalculoFinal` (pdi.pyc).
 */
export function computeFinalMetrics(
  countTotal: number,
  totalM: number,
  distEntreSurcosCM: number,
  cantSurcosVisibles?: number,
): CountMetrics {
  'worklet';
  const surcos =
    cantSurcosVisibles !== undefined
      ? cantSurcosVisibles
      : PDI_LEGACY_CONSTANTS.CANT_SURCOS_VISIBLES;
  if (totalM === 0 || distEntreSurcosCM <= 0 || surcos <= 0) {
    return {
      countTotal,
      totalM,
      cantidadTotalXHect: 0,
      densidadM2: 0,
      densidadAcre: 0,
      superficieM2: 0,
    };
  }
  const cantidadTotalXHect =
    (10000 * (countTotal / (totalM * surcos))) / (distEntreSurcosCM / 100);
  return {
    countTotal,
    totalM,
    cantidadTotalXHect,
    densidadM2: cantidadTotalXHect / 10000,
    densidadAcre: cantidadTotalXHect / 2.47105,
    superficieM2: totalM * surcos * (distEntreSurcosCM / 100),
  };
}

function medianOf(values: number[]): number {
  'worklet';
  const n = values.length;
  if (n === 0) {
    return 0;
  }
  const sorted = values.slice();
  sorted.sort((a, b) => a - b);
  const mid = Math.trunc(n / 2);
  if (n % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Camera travel implied by one matched plant since the last odometer update.
 * - A plant cut off by the frame border has a biased center, so its visible edge is used.
 * - Travel already added while the plant was missing is discounted, never added twice.
 */
function trackTravelPx(
  tr: TrackedPlant,
  det: { y: number; h: number; cy: number },
  odoPx: number,
  frameHeight: number,
): number {
  'worklet';
  const margin = PDI_LEGACY_CONSTANTS.EDGE_MARGIN;
  const cutTop = tr.y <= margin || det.y <= margin;
  const cutBottom =
    tr.y + tr.h >= frameHeight - margin || det.y + det.h >= frameHeight - margin;
  let dy = det.cy - tr.cy;
  if (cutTop && !cutBottom) {
    dy = det.y + det.h - (tr.y + tr.h);
  } else if (cutBottom && !cutTop) {
    dy = det.y - tr.y;
  }
  return dy - (odoPx - tr.seenAtPx);
}

/**
 * Average of the values that agree with the median. Boxes sit on whole pixels, so the plain
 * median rounds every frame the same way and drifts; averaging cancels that rounding.
 */
function robustMean(values: number[]): number {
  'worklet';
  const mid = medianOf(values);
  let sum = 0;
  let n = 0;
  for (let i = 0; i < values.length; i++) {
    if (Math.abs(values[i] - mid) <= PDI_LEGACY_CONSTANTS.ODOMETRY_INLIER_PX) {
      sum += values[i];
      n += 1;
    }
  }
  return n > 0 ? sum / n : mid;
}

/**
 * Advances the odometer with the typical travel of matched plants (one is enough).
 * When nothing can be matched, the stretch is estimated from the last walking speed, but only
 * once plants show up again, so pointing the phone away at the end never adds meters.
 */
function updateOdometer(
  state: TrackerState,
  travels: number[],
  hasDetections: boolean,
  geom: GeometryParams,
): void {
  'worklet';
  const valid: number[] = [];
  for (let i = 0; i < travels.length; i++) {
    if (travels[i] >= -PDI_LEGACY_CONSTANTS.ODOMETRY_MAX_BACK) {
      valid.push(travels[i]);
    }
  }

  if (valid.length > 0) {
    const travelPx = robustMean(valid);
    const perFrame = Math.max(0, travelPx / (state.blindFrames + 1));
    const k = PDI_LEGACY_CONSTANTS.ODOMETRY_SPEED_SMOOTHING;
    state.speedPx = state.speedPx === 0 ? perFrame : state.speedPx * (1 - k) + perFrame * k;
    state.odoPx += travelPx;
    state.blindFrames = 0;
  } else {
    state.blindFrames += 1;
    if (hasDetections) {
      const estimatedPx = Math.min(
        state.speedPx * state.blindFrames,
        geom.height * PDI_LEGACY_CONSTANTS.ODOMETRY_MAX_BLIND_SCREENS,
      );
      state.odoPx += estimatedPx;
      state.estimatedPx += estimatedPx;
      state.blindFrames = 0;
    }
  }

  // Slow walking builds up until it clears the jitter threshold instead of being discarded
  const advancePx = state.odoPx - state.maxOdoPx;
  if (advancePx > PDI_LEGACY_CONSTANTS.ODOMETRY_MIN_DY) {
    state.maxOdoPx = state.odoPx;
  }
}

/** Adds this frame's distance between furrow centers, using plants with `cy` in [minY, maxY). */
function addSeparationSample(
  hist: number[],
  dets: Array<{ cx: number; cy: number; furrow: 'left' | 'right' }>,
  minY: number,
  maxY: number,
): void {
  'worklet';
  let leftSum = 0;
  let leftN = 0;
  let rightSum = 0;
  let rightN = 0;
  for (let i = 0; i < dets.length; i++) {
    const det = dets[i];
    if (det.cy < minY || det.cy >= maxY) {
      continue;
    }
    if (det.furrow === 'left') {
      leftSum += det.cx;
      leftN += 1;
    } else {
      rightSum += det.cx;
      rightN += 1;
    }
  }
  if (leftN === 0 || rightN === 0) {
    return;
  }
  const bin = Math.round(
    (rightSum / rightN - leftSum / leftN) * PDI_LEGACY_CONSTANTS.SEPARATION_BINS_PER_PX,
  );
  while (hist.length <= bin) {
    hist.push(0);
  }
  hist[bin] += 1;
}

/**
 * Median furrow separation in px, or 0 while there are too few frames. The median keeps
 * weeds and off-center plants on some frames from shifting the scale.
 */
export function medianSeparationPx(hist: number[]): number {
  'worklet';
  let total = 0;
  for (let i = 0; i < hist.length; i++) {
    total += hist[i];
  }
  if (total < PDI_LEGACY_CONSTANTS.SEPARATION_MIN_FRAMES) {
    return 0;
  }
  let seen = 0;
  for (let i = 0; i < hist.length; i++) {
    seen += hist[i];
    if (seen * 2 >= total) {
      return i / PDI_LEGACY_CONSTANTS.SEPARATION_BINS_PER_PX;
    }
  }
  return 0;
}

/**
 * Persistent 1-to-1 tripwire tracker with furrow gating, missed-frame tolerance, and
 * one-shot `counted` flag per track (eliminating jitter and split-blob double counts).
 */
export function stepTripwireTracker(
  state: TrackerState,
  rawContoursBoxes: RawBox[],
  geom: GeometryParams,
  distEntreSurcosCM: number,
  splitMergedPlants: boolean = false,
): BoundingBox[] {
  'worklet';
  const rendered: BoundingBox[] = [];

  const filteredBoxes: RawBox[] = [];
  for (let i = 0; i < rawContoursBoxes.length; i++) {
    const b = rawContoursBoxes[i];
    const cx = Math.trunc(b[0] + b[2] / 2);
    if (isCentroidInReadingArea(cx, geom)) {
      filteredBoxes.push(b);
    }
  }

  const bboxesNew =
    filteredBoxes.length > 0
      ? nonMaxSuppressionFast(filteredBoxes, PDI_LEGACY_CONSTANTS.NMS_OVERLAP_THRESH)
      : [];

  if (state.doInitialize) {
    if (bboxesNew.length > 0) {
      state.doInitialize = false;
      state.bboxesOld = bboxesNew;
      state.tracks = [];

      for (let i = 0; i < bboxesNew.length; i++) {
        const b = bboxesNew[i];
        const cx = Math.trunc(b[0] + b[2] / 2);
        const cy = Math.trunc(b[1] + b[3] / 2);
        const alreadyBelow = cy >= geom.yLine;
        const furrow: 'left' | 'right' = cx <= geom.xCentro ? 'left' : 'right';

        state.tracks.push({
          id: state.nextTrackId++,
          cx,
          cy,
          x: b[0],
          y: b[1],
          w: b[2],
          h: b[3],
          furrow,
          counted: alreadyBelow,
          missedFrames: 0,
          seenAtPx: state.odoPx,
        });

        rendered.push({
          x: b[0],
          y: b[1],
          w: b[2],
          h: b[3],
          status: alreadyBelow ? 'counted' : 'pending',
        });
      }
    }
  } else {
    // 1-to-1 closest-distance matching gated by furrow and lateral displacement
    const maxDx = Math.max(45, geom.corridorHalfWidth);
    const detMeta: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      cx: number;
      cy: number;
      furrow: 'left' | 'right';
    }> = [];

    for (let d = 0; d < bboxesNew.length; d++) {
      const b = bboxesNew[d];
      const cx = Math.trunc(b[0] + b[2] / 2);
      const cy = Math.trunc(b[1] + b[3] / 2);
      detMeta.push({
        x: b[0],
        y: b[1],
        w: b[2],
        h: b[3],
        cx,
        cy,
        furrow: cx <= geom.xCentro ? 'left' : 'right',
      });
    }

    const candidates: Array<{ tIdx: number; dIdx: number; dist: number }> = [];
    for (let t = 0; t < state.tracks.length; t++) {
      const tr = state.tracks[t];
      for (let d = 0; d < detMeta.length; d++) {
        const det = detMeta[d];
        if (tr.furrow !== det.furrow) {
          continue;
        }
        const dx = det.cx - tr.cx;
        const absDx = dx < 0 ? -dx : dx;
        if (absDx > maxDx) {
          continue;
        }
        const dy = det.cy - tr.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < PDI_LEGACY_CONSTANTS.MIN_DIST) {
          candidates.push({ tIdx: t, dIdx: d, dist });
        }
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);

    const matchedTrack: boolean[] = [];
    for (let t = 0; t < state.tracks.length; t++) {
      matchedTrack.push(false);
    }
    const matchedDet: boolean[] = [];
    for (let d = 0; d < detMeta.length; d++) {
      matchedDet.push(false);
    }

    const nextTracks: TrackedPlant[] = [];
    const travels: number[] = [];
    const crossings: Array<{ dIdx: number; plants: number }> = [];

    for (let c = 0; c < candidates.length; c++) {
      const pair = candidates[c];
      if (matchedTrack[pair.tIdx] || matchedDet[pair.dIdx]) {
        continue;
      }
      matchedTrack[pair.tIdx] = true;
      matchedDet[pair.dIdx] = true;

      const tr = state.tracks[pair.tIdx];
      const det = detMeta[pair.dIdx];
      const prevCy = tr.cy;
      travels.push(trackTravelPx(tr, det, state.odoPx, geom.height));

      let counted = tr.counted;
      if (!counted && prevCy < geom.yLine && det.cy >= geom.yLine) {
        counted = true;
        // When splitMergedPlants is enabled, blobs taller than 2x the blue reference square
        // estimate multiple clustered plants; otherwise 1 contour = 1 plant.
        const cantPlantas =
          splitMergedPlants && geom.anchoROImean > 0
            ? Math.max(1, Math.trunc(det.h / (2 * geom.anchoROImean)) + 1)
            : 1;
        state.countTotal += cantPlantas;
        crossings.push({ dIdx: pair.dIdx, plants: cantPlantas });
      }

      nextTracks.push({
        id: tr.id,
        cx: det.cx,
        cy: det.cy,
        x: det.x,
        y: det.y,
        w: det.w,
        h: det.h,
        furrow: det.furrow,
        counted,
        missedFrames: 0,
        seenAtPx: tr.seenAtPx,
      });

      rendered.push({
        x: det.x,
        y: det.y,
        w: det.w,
        h: det.h,
        status: counted ? 'counted' : 'pending',
      });
    }

    // Keep recently unmatched tracks briefly to survive single-frame flicker/occlusion
    for (let t = 0; t < state.tracks.length; t++) {
      if (!matchedTrack[t]) {
        const tr = state.tracks[t];
        const nextMissed = tr.missedFrames + 1;
        if (nextMissed <= PDI_LEGACY_CONSTANTS.MAX_MISSED_FRAMES) {
          nextTracks.push({
            id: tr.id,
            cx: tr.cx,
            cy: tr.cy,
            x: tr.x,
            y: tr.y,
            w: tr.w,
            h: tr.h,
            furrow: tr.furrow,
            counted: tr.counted,
            missedFrames: nextMissed,
            seenAtPx: tr.seenAtPx,
          });
        }
      }
    }

    // Spawn new tracks for unmatched detections.
    // Any detection appearing for the first time already at/below yLine starts as `counted = true`
    // so split fragments below the tripwire never trigger phantom counts.
    for (let d = 0; d < detMeta.length; d++) {
      if (!matchedDet[d]) {
        const det = detMeta[d];
        const alreadyBelow = det.cy >= geom.yLine;
        nextTracks.push({
          id: state.nextTrackId++,
          cx: det.cx,
          cy: det.cy,
          x: det.x,
          y: det.y,
          w: det.w,
          h: det.h,
          furrow: det.furrow,
          counted: alreadyBelow,
          missedFrames: 0,
          seenAtPx: state.odoPx,
        });
        rendered.push({
          x: det.x,
          y: det.y,
          w: det.w,
          h: det.h,
          status: alreadyBelow ? 'counted' : 'pending',
        });
      }
    }

    updateOdometer(state, travels, detMeta.length > 0, geom);
    for (let t = 0; t < nextTracks.length; t++) {
      if (nextTracks[t].missedFrames === 0) {
        nextTracks[t].seenAtPx = state.odoPx;
      }
    }

    addSeparationSample(state.sepAll, detMeta, 0, geom.height);
    addSeparationSample(state.sepTop, detMeta, 0, geom.yCentro);
    addSeparationSample(state.sepBottom, detMeta, geom.yCentro, geom.height);

    // Recorded after the odometer update so the position belongs to this same frame
    for (let c = 0; c < crossings.length; c++) {
      const det = detMeta[crossings[c].dIdx];
      state.plants.push({
        furrow: det.furrow,
        posPx: state.odoPx + geom.yLine - det.cy,
        x: det.x,
        y: det.y,
        w: det.w,
        h: det.h,
        plants: crossings[c].plants,
        areaPx: 0,
        greenPx: 0,
      });
    }

    state.tracks = nextTracks;
    state.bboxesOld = bboxesNew;
  }

  const separationPx = medianSeparationPx(state.sepAll);
  state.scaleMPerPx =
    separationPx > 0 ? distEntreSurcosCM / separationPx / 100 : geom.escalaPXaM;
  state.totalM = state.maxOdoPx * state.scaleMPerPx;

  const finalMetrics = computeFinalMetrics(state.countTotal, state.totalM, distEntreSurcosCM);
  state.cantidadTotalXHect = finalMetrics.cantidadTotalXHect;
  state.densidadM2 = finalMetrics.densidadM2;
  state.densidadAcre = finalMetrics.densidadAcre;
  state.superficieM2 = finalMetrics.superficieM2;

  return rendered;
}
