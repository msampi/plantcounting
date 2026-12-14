/**
 * Native OpenCV Frame Processor implementation matching `legacy/private-extracted/pdi.pyc`
 * bit-for-bit using `react-native-fast-opencv` (JSI C++ OpenCV) inside VisionCamera worklets.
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
  areaBlob: number;
  distEntreSurcosCM: number;
  lowHCalibrate: number;
  lowHCount: number;
  highH: number;
  lowS: number;
  lowV: number;
  showMask: boolean;
}

/**
 * Runs exact legacy `PDI.Calibrar` or `PDI.Contar` over an upright RGB uint8 buffer (480x640).
 * Every OpenCV native Mat/Vector/Scalar is explicitly released inside `finally` to prevent leaks.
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

    if (mode === 'calibrate') {
      // Exact legacy PDI.Calibrar morphology (erode 1 -> dilate 2 -> filter -> dilate 2 -> threshold)
      OpenCV.morphologyEx(frameThr, frameBin, MorphTypes.MORPH_ERODE, kernel, anchor, 1);
      OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 2);

      OpenCV.findContours(
        frameBin,
        initialContours,
        RetrievalModes.RETR_TREE,
        ContourApproximationModes.CHAIN_APPROX_SIMPLE,
      );

      const nInit = initialContours.length;
      for (let i = 0; i < nInit; i++) {
        const c = initialContours.get(i);
        const rect = OpenCV.boundingRect(c);
        const w = rect.width;
        rect.release();
        c.release();
        if (w < geom.anchoMin || w > 4 * geom.anchoMin) {
          OpenCV.drawContours(frameBin, initialContours, i, blackScalar, -1, LineTypes.LINE_8);
        }
      }

      OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 2);
      OpenCV.threshold(frameBin, frameUmb, 127, 255, ThresholdTypes.THRESH_BINARY);

      OpenCV.findContours(
        frameUmb,
        finalContours,
        RetrievalModes.RETR_TREE,
        ContourApproximationModes.CHAIN_APPROX_SIMPLE,
      );

      const contoursOut: ContourPolyline[] = [];
      const nFinal = finalContours.length;
      // Cap at 80 contours for smooth SVG rendering in noisy scenes
      const maxContours = nFinal < 80 ? nFinal : 80;
      for (let i = 0; i < maxContours; i++) {
        const pv = finalContours.get(i);
        const pts = pv.getAll();
        const step = pts.length > 40 ? Math.ceil(pts.length / 40) : 1;
        let poly = '';
        for (let p = 0; p < pts.length; p += step) {
          const pt = pts[p];
          poly += `${pt.x},${pt.y} `;
          pt.release();
        }
        // Release any skipped Point handles
        if (step > 1) {
          for (let p = 0; p < pts.length; p++) {
            if (p % step !== 0) {
              pts[p].release();
            }
          }
        }
        if (poly.length > 0) {
          contoursOut.push({ points: poly.trim() });
        }
        pv.release();
      }

      const maskBase64 = params.showMask ? frameUmb.toBase64() : undefined;

      return {
        mode: 'calibrate',
        width,
        height,
        yLine: geom.yLine,
        xCentro: geom.xCentro,
        yCentro: geom.yCentro,
        xBarritas: geom.xBarritas,
        anchoMin: geom.anchoMin,
        distEntreSurcosPX: geom.distEntreSurcosPX,
        boxes: [],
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
    }

    // Exact legacy PDI.Contar morphology (erode 1 -> dilate 3 -> filter w < anchoMin -> dilate 3 -> threshold -> erode 3)
    OpenCV.morphologyEx(frameThr, frameBin, MorphTypes.MORPH_ERODE, kernel, anchor, 1);
    OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 3);

    OpenCV.findContours(
      frameBin,
      initialContours,
      RetrievalModes.RETR_TREE,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    const nInit = initialContours.length;
    for (let i = 0; i < nInit; i++) {
      const c = initialContours.get(i);
      const rect = OpenCV.boundingRect(c);
      const w = rect.width;
      rect.release();
      c.release();
      if (w < geom.anchoMin) {
        OpenCV.drawContours(frameBin, initialContours, i, blackScalar, -1, LineTypes.LINE_8);
      }
    }

    OpenCV.morphologyEx(frameBin, frameBin, MorphTypes.MORPH_DILATE, kernel, anchor, 3);
    OpenCV.threshold(frameBin, frameUmb, 127, 255, ThresholdTypes.THRESH_BINARY);
    OpenCV.morphologyEx(frameUmb, frameUmb, MorphTypes.MORPH_ERODE, kernel, anchor, 3);

    OpenCV.findContours(
      frameUmb,
      finalContours,
      RetrievalModes.RETR_TREE,
      ContourApproximationModes.CHAIN_APPROX_SIMPLE,
    );

    const rawBoxes: RawBox[] = [];
    const countContours: ContourPolyline[] = [];
    const nFinal = finalContours.length;
    const maxDrawContours = nFinal < 60 ? nFinal : 60;
    for (let i = 0; i < nFinal; i++) {
      const c = finalContours.get(i);
      const rect = OpenCV.boundingRect(c);
      rawBoxes.push([rect.x, rect.y, rect.width, rect.height]);
      const cy = Math.trunc(rect.y + rect.height / 2);

      if (i < maxDrawContours) {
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
          countContours.push({
            points: poly.trim(),
            status: cy >= geom.yLine ? 'counted' : 'pending',
          });
        }
      }

      rect.release();
      c.release();
    }

    const boxes = stepTripwireTracker(trackerState, rawBoxes, geom, params.distEntreSurcosCM);
    const maskBase64 = params.showMask ? frameUmb.toBase64() : undefined;

    return {
      mode: 'count',
      width,
      height,
      yLine: geom.yLine,
      xCentro: geom.xCentro,
      yCentro: geom.yCentro,
      xBarritas: geom.xBarritas,
      anchoMin: geom.anchoMin,
      distEntreSurcosPX: geom.distEntreSurcosPX,
      boxes,
      contours: countContours,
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
  // On Android back camera, sensorRotationDegrees=90 maps to landscape-left (needs 90deg CW)
  switch (frameOrientation) {
    case 'landscape-left':
      return '90deg';
    case 'landscape-right':
      return '270deg';
    case 'portrait-upside-down':
      return '180deg';
    default:
      return '0deg';
  }
}

export { PDI_LEGACY_CONSTANTS };
