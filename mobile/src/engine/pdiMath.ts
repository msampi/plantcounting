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
 * - Walked distance from visual odometry: median downward pixel travel of matched plants,
 *   converted with the calibration px→m scale. Independent of plant spacing.
 */
import type { BoundingBox, CountMetrics } from '../types/app';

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
  MIN_ODOMETRY_TRACKS: 2,
  ODOMETRY_MIN_DY: 1.5,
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
 * Adds walked meters from camera motion: median downward displacement of matched
 * plants this frame, converted with the furrow calibration scale.
 */
function accumulateTravelMeters(
  state: TrackerState,
  matchedDy: number[],
  geom: GeometryParams,
): void {
  'worklet';
  if (matchedDy.length < PDI_LEGACY_CONSTANTS.MIN_ODOMETRY_TRACKS) {
    return;
  }
  const travelPx = medianOf(matchedDy);
  if (travelPx > PDI_LEGACY_CONSTANTS.ODOMETRY_MIN_DY) {
    state.totalM += travelPx * geom.escalaPXaM;
  }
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
    const matchedDy: number[] = [];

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
      matchedDy.push(det.cy - prevCy);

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

    accumulateTravelMeters(state, matchedDy, geom);

    state.tracks = nextTracks;
    state.bboxesOld = bboxesNew;
  }

  const finalMetrics = computeFinalMetrics(state.countTotal, state.totalM, distEntreSurcosCM);
  state.cantidadTotalXHect = finalMetrics.cantidadTotalXHect;
  state.densidadM2 = finalMetrics.densidadM2;
  state.densidadAcre = finalMetrics.densidadAcre;

  return rendered;
}
