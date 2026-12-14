/**
 * Pure TypeScript / Worklet-safe tracking, NMS, calibration geometry,
 * and agronomic calculation math matching `legacy/private-extracted/pdi.pyc` exactly.
 */
import type { BoundingBox, CountMetrics } from '../types/app';

export type RawBox = [number, number, number, number]; // [x, y, w, h]

export interface TrackerState {
  doInitialize: boolean;
  bboxesOld: RawBox[];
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
  anchoROImean: number;
  anchoMin: number;
  distEntreSurcosPX: number;
  escalaPXaM: number;
  yLine: number;
}

export const PDI_LEGACY_CONSTANTS = {
  PROCESS_WIDTH: 480,
  PROCESS_HEIGHT: 640,
  ALTURA: 0.75,
  MIN_DIST: 100,
  ANCHO_MIN_INI: 40,
  CANT_SURCOS_VISIBLES: 2,
  NMS_OVERLAP_THRESH: 0.9,
} as const;

export function createTrackerState(): TrackerState {
  'worklet';
  return {
    doInitialize: true,
    bboxesOld: [],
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
  state.countTotal = 0;
  state.totalM = 0;
  state.cantidadTotalXHect = 0;
  state.densidadM2 = 0;
  state.densidadAcre = 0;
}

/**
 * Exact calibration geometry from `PDI.Calibrar` (pdi.pyc lines 473-498).
 * `distBarrasNormalized` corresponds to Kivy's `id_slider_centros.value_normalized` (0..1).
 * `areaBlob` corresponds to `id_slider_size.value` (0.25..3.0).
 */
export function computeCalibrationGeometry(
  width: number,
  height: number,
  distBarrasNormalized: number,
  areaBlob: number,
  distEntreSurcosCM: number,
): GeometryParams {
  'worklet';
  const xCentro = Math.trunc(width / 2.0);
  const yCentro = Math.trunc(height / 2.0);
  const xBarritas = Math.trunc(xCentro * distBarrasNormalized);
  const anchoROImean = Math.trunc(PDI_LEGACY_CONSTANTS.ANCHO_MIN_INI * (areaBlob + 0.5));
  const anchoMin = Math.max(
    1,
    Math.trunc((PDI_LEGACY_CONSTANTS.ANCHO_MIN_INI * (areaBlob + 0.5)) / 2),
  );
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
    anchoROImean,
    anchoMin,
    distEntreSurcosPX,
    escalaPXaM,
    yLine,
  };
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

/**
 * Exact port of the tracking & tripwire section of `PDI.Contar` (pdi.pyc lines 163-235).
 */
export function stepTripwireTracker(
  state: TrackerState,
  rawContoursBoxes: RawBox[],
  geom: GeometryParams,
  distEntreSurcosCM: number,
): BoundingBox[] {
  'worklet';
  const rendered: BoundingBox[] = [];
  const factorPersp = 1 - (0.3 * geom.distEntreSurcosPX) / geom.width;

  if (rawContoursBoxes.length > 0) {
    if (state.doInitialize) {
      state.bboxesOld = nonMaxSuppressionFast(
        rawContoursBoxes,
        PDI_LEGACY_CONSTANTS.NMS_OVERLAP_THRESH,
      );
      state.doInitialize = false;

      let distNextBlob = 2 * geom.height;
      for (let i = 0; i < state.bboxesOld.length; i++) {
        const boxOld = state.bboxesOld[i];
        const cy = Math.trunc(boxOld[1] + boxOld[3] / 2);
        const distBlob = geom.yLine - cy;
        if (distBlob > 0 && distBlob < distNextBlob) {
          distNextBlob = distBlob;
        }
      }
      if (distNextBlob < 2 * geom.height) {
        state.totalM += (distNextBlob * geom.escalaPXaM) / factorPersp;
      }

      for (let i = 0; i < state.bboxesOld.length; i++) {
        const b = state.bboxesOld[i];
        rendered.push({ x: b[0], y: b[1], w: b[2], h: b[3], status: 'pending' });
      }
    } else {
      const bboxesNew = nonMaxSuppressionFast(
        rawContoursBoxes,
        PDI_LEGACY_CONSTANTS.NMS_OVERLAP_THRESH,
      );

      if (bboxesNew.length > 0) {
        for (let i = 0; i < bboxesNew.length; i++) {
          const box = bboxesNew[i];
          const x = box[0];
          const y = box[1];
          const w = box[2];
          const h = box[3];
          const cxNew = Math.trunc(x + w / 2);
          const cyNew = Math.trunc(y + h / 2);

          if (cyNew >= geom.yLine) {
            let bbCounted = false;

            if (state.bboxesOld.length > 0) {
              for (let j = 0; j < state.bboxesOld.length; j++) {
                const boxOld = state.bboxesOld[j];
                const cxOld = Math.trunc(boxOld[0] + boxOld[2] / 2);
                const cyOld = Math.trunc(boxOld[1] + boxOld[3] / 2);
                const dx = cxNew - cxOld;
                const dy = cyNew - cyOld;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < PDI_LEGACY_CONSTANTS.MIN_DIST) {
                  if (cyNew >= geom.yLine && cyOld < geom.yLine) {
                    bbCounted = true;
                    const cantPlantas = Math.trunc(h / (3.5 * geom.anchoMin)) + 1;
                    state.countTotal += cantPlantas;
                  }
                  break;
                }
              }

              if (bbCounted) {
                let distNextBlob = 2 * geom.height;
                for (let k = 0; k < bboxesNew.length; k++) {
                  const bDist = bboxesNew[k];
                  const cyDist = Math.trunc(bDist[1] + bDist[3] / 2);
                  const distBlob = geom.yLine - cyDist;
                  if (distBlob > 0 && distBlob < distNextBlob) {
                    distNextBlob = distBlob;
                  }
                }
                if (distNextBlob < 2 * geom.height) {
                  state.totalM += (distNextBlob * geom.escalaPXaM) / factorPersp;
                }
              }
            }

            rendered.push({ x, y, w, h, status: 'counted' });
          } else {
            rendered.push({ x, y, w, h, status: 'pending' });
          }
        }

        state.bboxesOld = bboxesNew;
      }
    }
  }

  const finalMetrics = computeFinalMetrics(state.countTotal, state.totalM, distEntreSurcosCM);
  state.cantidadTotalXHect = finalMetrics.cantidadTotalXHect;
  state.densidadM2 = finalMetrics.densidadM2;
  state.densidadAcre = finalMetrics.densidadAcre;

  return rendered;
}
