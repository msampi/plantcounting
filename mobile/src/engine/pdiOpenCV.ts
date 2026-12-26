/**
 * Native OpenCV Frame Processor implementation using `react-native-fast-opencv`
 * (JSI C++ OpenCV) inside VisionCamera worklets.
 *
 * Uses a single unified segmentation + morphology + size-filtering pipeline for both
 * `calibrate` and `count` modes so what the operator sees during calibration matches
 * what gets counted 1:1.
 */
import {
  ColorConversionCodes,
  ContourApproximationModes,
  DataTypes,
  LineTypes,
  MorphShapes,
  MorphTypes,
  OpenCV,
  RetrievalModes,
  ThresholdTypes,
} from 'react-native-fast-opencv';
import type { ContourPolyline, FrameOverlayState } from '../types/app';
import {
  computeCalibrationGeometry,
  isCentroidInReadingArea,
  passesPlantSizeFilter,
  PDI_LEGACY_CONSTANTS,
  stepTripwireTracker,
  type RawBox,
  type TrackerState,
} from './pdiMath';

export interface ProcessFrameParams {
  width: number;
  height: number;
  mode: 'calibrate' | 'count';
  distBarrasNormalized: number;
  readingAreaNormalized: number;
  areaBlob: number;
  distEntreSurcosCM: number;
  lowHCalibrate: number;
  lowHCount: number;
  highH: number;
  lowS: number;
  lowV: number;
  showMask: boolean;
  splitMergedPlants: boolean;
}

/**
 * Runs unified plant segmentation + reading-corridor centroid filtering over an upright
 * RGB uint8 buffer (480x640). Every OpenCV native Mat/Vector/Scalar is explicitly released
 * inside `finally` to prevent native memory leaks.
 */
export function processRgbFrameWithOpenCV(
  rgbBuffer: Uint8Array,
  params: ProcessFrameParams,
  trackerState: TrackerState,
  fps: number,
): FrameOverlayState {
  'worklet';
  const { width, height, mode } = params;
  const geom = computeCalibrationGeometry(
    width,
    height,
    params.distBarrasNormalized,
    params.areaBlob,
    params.distEntreSurcosCM,
    params.readingAreaNormalized,
  );

  const src = OpenCV.Mat.createFromVisionCameraFrameBuffer(height, width, 3, rgbBuffer);
  const imgHSV = OpenCV.Mat.create(height, width, DataTypes.CV_8UC3);
  const frameThr = OpenCV.Mat.create(height, width, DataTypes.CV_8UC1);
  const frameBin = OpenCV.Mat.create(height, width, DataTypes.CV_8UC1);
  const frameUmb = OpenCV.Mat.create(height, width, DataTypes.CV_8UC1);

  const kSize = OpenCV.Size.create(3, 3);
  const kernel = OpenCV.getStructuringElement(MorphShapes.MORPH_RECT, kSize);
  const anchor = OpenCV.Point.create(-1, -1);
  const blackScalar = OpenCV.Scalar.create(0, 0, 0);

  const lowH = mode === 'calibrate' ? params.lowHCalibrate : params.lowHCount;
  const lowScalar = OpenCV.Scalar.create(lowH, params.lowS, params.lowV);
  const highScalar = OpenCV.Scalar.create(params.highH, 255, 255);

  const initialContours = OpenCV.PointVectorOfVectors.create();
  const finalContours = OpenCV.PointVectorOfVectors.create();

  try {
    // Resize plugin delivers RGB; COLOR_RGB2HSV produces exact same OpenCV HSV as COLOR_BGR2HSV on BGR
    OpenCV.cvtColor(src, imgHSV, ColorConversionCodes.COLOR_RGB2HSV);
    OpenCV.inRange(imgHSV, lowScalar, highScalar, frameThr);

    // Unified morphology for BOTH Calibrate and Count:
    // erode(1) removes 1px noise -> dilate(3) reconnects split leaves ->
    // orientation-independent size filter -> close (dilate 3 + threshold + erode 3)
    OpenCV.morphologyEx(frameThr, frameBin, MorphTypes.MORPH_ERODE, kernel, anchor, 1);
    OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 3);

    OpenCV.findContours(
      frameBin,
      initialContours,
      RetrievalModes.RETR_EXTERNAL,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    const nInit = initialContours.length;
    for (let i = 0; i < nInit; i++) {
      const c = initialContours.get(i);
      const rect = OpenCV.boundingRect(c);
      const w = rect.width;
      const h = rect.height;
      const area = OpenCV.contourArea(c).value;
      rect.release();
      c.release();
      if (!passesPlantSizeFilter(w, h, area, geom)) {
        OpenCV.drawContours(frameBin, initialContours, i, blackScalar, -1, LineTypes.LINE_8);
      }
    }

    OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 3);
    OpenCV.threshold(frameBin, frameUmb, 127, 255, ThresholdTypes.THRESH_BINARY);
    OpenCV.morphologyEx(frameUmb, frameUmb, MorphTypes.MORPH_ERODE, kernel, anchor, 3);

    OpenCV.findContours(
      frameUmb,
      finalContours,
      RetrievalModes.RETR_EXTERNAL,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    const rawBoxes: RawBox[] = [];
    const contoursOut: ContourPolyline[] = [];
    const maxDrawContours = mode === 'calibrate' ? 80 : 60;
    const nFinal = finalContours.length;

    // Filter by centroid `cx` after contour extraction so crop plants with leaves extending
    // past the dashed corridor lines remain intact while inter-row weeds are ignored.
    for (let i = 0; i < nFinal; i++) {
      const c = finalContours.get(i);
      const rect = OpenCV.boundingRect(c);
      const cx = Math.trunc(rect.x + rect.width / 2);
      if (!isCentroidInReadingArea(cx, geom)) {
        rect.release();
        c.release();
        continue;
      }

      if (mode === 'count') {
        rawBoxes.push([rect.x, rect.y, rect.width, rect.height]);
      }

      const cy = Math.trunc(rect.y + rect.height / 2);

      if (contoursOut.length < maxDrawContours) {
        const pts = c.getAll();
        const step = pts.length > 40 ? Math.ceil(pts.length / 40) : 1;
        let poly = '';
        for (let p = 0; p < pts.length; p += step) {
          const pt = pts[p];
          poly += `${pt.x},${pt.y} `;
          pt.release();
        }
        if (step > 1) {
          for (let p = 0; p < pts.length; p++) {
            if (p % step !== 0) {
              pts[p].release();
            }
          }
        }
        if (poly.length > 0) {
          contoursOut.push(
            mode === 'count'
              ? { points: poly.trim(), status: cy >= geom.yLine ? 'counted' : 'pending' }
              : { points: poly.trim() },
          );
        }
      }

      rect.release();
      c.release();
    }

    const boxes =
      mode === 'count'
        ? stepTripwireTracker(
            trackerState,
            rawBoxes,
            geom,
            params.distEntreSurcosCM,
            params.splitMergedPlants,
          )
        : [];
    const maskBase64 = params.showMask ? frameUmb.toBase64() : undefined;

    return {
      mode,
      width,
      height,
      yLine: geom.yLine,
      xCentro: geom.xCentro,
      yCentro: geom.yCentro,
      xBarritas: geom.xBarritas,
      corridorHalfWidth: geom.corridorHalfWidth,
      leftCorridorMinX: geom.leftCorridorMinX,
      leftCorridorMaxX: geom.leftCorridorMaxX,
      rightCorridorMinX: geom.rightCorridorMinX,
      rightCorridorMaxX: geom.rightCorridorMaxX,
      anchoMin: geom.anchoMin,
      areaMin: geom.areaMin,
      distEntreSurcosPX: geom.distEntreSurcosPX,
      boxes,
      contours: contoursOut,
      metrics: {
        countTotal: trackerState.countTotal,
        totalM: trackerState.totalM,
        cantidadTotalXHect: trackerState.cantidadTotalXHect,
        densidadM2: trackerState.densidadM2,
        densidadAcre: trackerState.densidadAcre,
      },
      fps,
      maskBase64,
    };
  } finally {
    src.release();
    imgHSV.release();
    frameThr.release();
    frameBin.release();
    frameUmb.release();
    kSize.release();
    kernel.release();
    anchor.release();
    blackScalar.release();
    lowScalar.release();
    highScalar.release();
    initialContours.release();
    finalContours.release();
  }
}

export function getUprightRotation(
  frameOrientation: string,
  override: 'auto' | '0deg' | '90deg' | '180deg' | '270deg',
  isIOS: boolean,
): '0deg' | '90deg' | '180deg' | '270deg' {
  'worklet';
  if (override !== 'auto') {
    return override;
  }
  if (isIOS) {
    // On iOS back camera, AVCaptureVideoDataOutput defaults to landscape-right (needs 90deg CW)
    switch (frameOrientation) {
      case 'landscape-right':
        return '90deg';
      case 'landscape-left':
        return '270deg';
      case 'portrait-upside-down':
        return '180deg';
      default:
        return '0deg';
    }
  }
  // Android back-camera buffers are landscape (sensor 90°) even when the activity is
  // portrait. VisionCamera often reports 'portrait' for the UI orientation, so treating
  // that as 0deg leaves plants sideways. Field testing: 90deg CW is the upright buffer.
  switch (frameOrientation) {
    case 'landscape-right':
      return '270deg';
    case 'portrait-upside-down':
      return '180deg';
    case 'landscape-left':
    case 'portrait':
    default:
      return '90deg';
  }
}

export { PDI_LEGACY_CONSTANTS };
