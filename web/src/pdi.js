/**
 * Port faithful to PlantCensus v2.1 (`legacy/private-extracted/pdi.pyc`).
 *
 * All image-processing steps mirror the verified Python 3.8 bytecode:
 *   1. RGB -> OpenCV HSV (H: 0..179, S: 0..255, V: 0..255)
 *   2. HSV inRange green segmentation
 *   3. 3x3 morphological erode / dilate
 *   4. Connected-component bounding boxes + width filtering
 *   5. Non-Maximum Suppression (NMS)
 *   6. Tripwire line-crossing centroid tracker + furrow scale & density math
 */

export const DEFAULT_CONFIG = {
  // OpenCV HSV ranges from PDI.__init__
  iLowH_amaVerde: 20, // used in Calibrar
  iLowH_verde: 40, // used in Contar
  iHighH: 80,
  iLowS: 50,
  iHighS: 255,
  iLowV: 50,
  iHighV: 255,

  // Geometry & tracking defaults from PDI.__init__
  altura: 0.75, // yLine = floor(height * altura)
  minDist: 100, // max centroid matching distance (px)
  anchoMin_ini: 40, // base minimum blob width
  cantSurcosVisibles: 2,
  distEntreSurcosCM: 53,

  // Slider defaults from Conteo.kv / AndroidCam.py
  distBarras: 0.5, // 0.01 .. 1.0 (id_slider_centros.value_normalized)
  areaBlob: 1.0, // 0.25 .. 3.0 (id_slider_size.value, default 1 in Conteo.kv)

  // Optional PoC helper: 'down' matches original APK (plants move top -> bottom)
  direction: 'down', // 'down' | 'up'
};

/**
 * Converts RGBA ImageData to binary mask (0 or 255) using OpenCV HSV thresholds.
 * OpenCV HSV ranges: H in [0, 179], S in [0, 255], V in [0, 255].
 */
export function rgbToHsvInRange(rgba, width, height, lowH, lowS, lowV, highH, highS, highV, outMask) {
  const pixelCount = width * height;
  const mask = outMask && outMask.length === pixelCount ? outMask : new Uint8Array(pixelCount);

  for (let i = 0, p = 0; i < pixelCount; i++, p += 4) {
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];

    const max = r > g ? (r > b ? r : b) : g > b ? g : b;
    if (max < lowV || max > highV) {
      mask[i] = 0;
      continue;
    }

    const min = r < g ? (r < b ? r : b) : g < b ? g : b;
    const delta = max - min;

    // S = round(255 * delta / max)
    const s = max === 0 ? 0 : Math.round((delta * 255) / max);
    if (s < lowS || s > highS) {
      mask[i] = 0;
      continue;
    }

    let hDeg = 0;
    if (delta !== 0) {
      if (max === r) {
        hDeg = 60 * ((g - b) / delta);
        if (hDeg < 0) hDeg += 360;
      } else if (max === g) {
        hDeg = 60 * ((b - r) / delta + 2);
      } else {
        hDeg = 60 * ((r - g) / delta + 4);
      }
    }

    const h = Math.round(hDeg / 2); // 0..180 -> wrap 180 to 0
    const hCv = h >= 180 ? 0 : h;

    mask[i] = hCv >= lowH && hCv <= highH ? 255 : 0;
  }

  return mask;
}

/**
 * 3x3 binary erosion (all 9 neighbors in 3x3 window must be non-zero).
 * Border replication matches OpenCV BORDER_CONSTANT/BORDER_REPLICATE safely for binary masks.
 */
export function erode3x3(src, width, height, iterations = 1) {
  let curr = src;
  let next = new Uint8Array(width * height);

  for (let iter = 0; iter < iterations; iter++) {
    next.fill(0);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      const rowUp = row - width;
      const rowDn = row + width;
      for (let x = 1; x < width - 1; x++) {
        if (
          curr[rowUp + x - 1] &&
          curr[rowUp + x] &&
          curr[rowUp + x + 1] &&
          curr[row + x - 1] &&
          curr[row + x] &&
          curr[row + x + 1] &&
          curr[rowDn + x - 1] &&
          curr[rowDn + x] &&
          curr[rowDn + x + 1]
        ) {
          next[row + x] = 255;
        }
      }
    }
    const tmp = curr;
    curr = next;
    next = tmp;
  }

  return curr;
}

/**
 * 3x3 binary dilation (any neighbor in 3x3 window is non-zero).
 */
export function dilate3x3(src, width, height, iterations = 1) {
  let curr = src;
  let next = new Uint8Array(width * height);

  for (let iter = 0; iter < iterations; iter++) {
    next.fill(0);
    for (let y = 0; y < height; y++) {
      const row = y * width;
      const yMin = y > 0 ? y - 1 : 0;
      const yMax = y < height - 1 ? y + 1 : height - 1;
      for (let x = 0; x < width; x++) {
        if (!curr[row + x]) continue;
        const xMin = x > 0 ? x - 1 : 0;
        const xMax = x < width - 1 ? x + 1 : width - 1;
        for (let ny = yMin; ny <= yMax; ny++) {
          const nrow = ny * width;
          for (let nx = xMin; nx <= xMax; nx++) {
            next[nrow + nx] = 255;
          }
        }
      }
    }
    const tmp = curr;
    curr = next;
    next = tmp;
  }

  return curr;
}

/**
 * Extracts 8-connected foreground components with bounding boxes and label map.
 * Matches cv2.findContours + cv2.boundingRect for solid binary blobs.
 */
export function findComponents(mask, width, height) {
  const n = width * height;
  const labels = new Int32Array(n);
  const queue = new Int32Array(n);
  const components = [];
  let nextLabel = 1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (mask[idx] === 0 || labels[idx] !== 0) continue;

      const label = nextLabel++;
      let head = 0;
      let tail = 0;
      queue[tail++] = idx;
      labels[idx] = label;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cy = (cur / width) | 0;
        const cx = cur - cy * width;
        area++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const y0 = cy > 0 ? cy - 1 : 0;
        const y1 = cy < height - 1 ? cy + 1 : height - 1;
        const x0 = cx > 0 ? cx - 1 : 0;
        const x1 = cx < width - 1 ? cx + 1 : width - 1;

        for (let ny = y0; ny <= y1; ny++) {
          const nrow = ny * width;
          for (let nx = x0; nx <= x1; nx++) {
            const nIdx = nrow + nx;
            if (mask[nIdx] !== 0 && labels[nIdx] === 0) {
              labels[nIdx] = label;
              queue[tail++] = nIdx;
            }
          }
        }
      }

      components.push({
        label,
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        area,
      });
    }
  }

  return { components, labels };
}

/**
 * Exact port of PDI.non_max_suppression_fast(boxes, overlapThresh).
 * Each box is [x, y, w, h].
 */
export function nonMaxSuppressionFast(boxes, overlapThresh) {
  if (!boxes || boxes.length === 0) return [];

  const n = boxes.length;
  const x1 = new Float64Array(n);
  const y1 = new Float64Array(n);
  const x2 = new Float64Array(n);
  const y2 = new Float64Array(n);
  const area = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    x1[i] = boxes[i][0];
    y1[i] = boxes[i][1];
    x2[i] = boxes[i][0] + boxes[i][2];
    y2[i] = boxes[i][1] + boxes[i][3];
    area[i] = (x2[i] - x1[i] + 1) * (y2[i] - y1[i] + 1);
  }

  let idxs = Array.from({ length: n }, (_, i) => i).sort((a, b) => y2[a] - y2[b]);
  const pick = [];

  while (idxs.length > 0) {
    const last = idxs.length - 1;
    const i = idxs[last];
    pick.push(i);

    const remaining = [];
    for (let k = 0; k < last; k++) {
      const j = idxs[k];
      const xx1 = Math.max(x1[i], x1[j]);
      const yy1 = Math.max(y1[i], y1[j]);
      const xx2 = Math.min(x2[i], x2[j]);
      const yy2 = Math.min(y2[i], y2[j]);
      const w = Math.max(0, xx2 - xx1 + 1);
      const h = Math.max(0, yy2 - yy1 + 1);
      const overlap = (w * h) / area[j];
      if (overlap <= overlapThresh) {
        remaining.push(j);
      }
    }
    idxs = remaining;
  }

  return pick.map((idx) => [
    Math.trunc(boxes[idx][0]),
    Math.trunc(boxes[idx][1]),
    Math.trunc(boxes[idx][2]),
    Math.trunc(boxes[idx][3]),
  ]);
}

export class PDI {
  constructor(width = 480, height = 640, overrides = {}) {
    this.config = { ...DEFAULT_CONFIG, ...overrides };
    this.anchoScreen = width;
    this.altoScreen = height;

    this.anchoMin = Math.trunc((this.config.anchoMin_ini * (this.config.areaBlob + 0.5)) / 2);
    this.anchoROImean = Math.trunc(this.config.anchoMin_ini * (this.config.areaBlob + 0.5));
    this.distEntreSurcosPX = 240.0;
    this.escalaPXaM = this.config.distEntreSurcosCM / this.distEntreSurcosPX / 100;

    this.reset();
    this.updateCalibrationGeometry(width, height);
  }

  updateConfig(partial) {
    this.config = { ...this.config, ...partial };
    this.updateCalibrationGeometry(this.anchoScreen, this.altoScreen);
    this.calculoFinal();
  }

  updateCalibrationGeometry(width, height) {
    this.anchoScreen = width;
    this.altoScreen = height;
    const xCentro = Math.trunc(width / 2.0);
    const xBarritas = Math.trunc(xCentro * this.config.distBarras);
    this.anchoROImean = Math.trunc(this.config.anchoMin_ini * (this.config.areaBlob + 0.5));
    this.anchoMin = Math.max(2, Math.trunc((this.config.anchoMin_ini * (this.config.areaBlob + 0.5)) / 2));
    this.distEntreSurcosPX = 2 * xBarritas;
    if (xBarritas === 0) {
      this.escalaPXaM = this.config.distEntreSurcosCM / 1 / 100;
    } else {
      this.escalaPXaM = this.config.distEntreSurcosCM / this.distEntreSurcosPX / 100;
    }
  }

  reset() {
    this.doInitialize = true;
    this.bboxesOld = [];
    this.bboxesNew = [];
    this.countTotal = 0;
    this.totalM = 0.0;
    this.cantidad_total_xhect = 0.0;
    this.densidadM2 = 0.0;
    this.densidadAcre = 0.0;
    this.lastEventCount = 0;
    this.events = [];
  }

  calculoFinal() {
    if (this.totalM !== 0 && this.config.distEntreSurcosCM > 0 && this.config.cantSurcosVisibles > 0) {
      this.cantidad_total_xhect =
        (10000 * (this.countTotal / (this.totalM * this.config.cantSurcosVisibles))) /
        (this.config.distEntreSurcosCM / 100);
      this.densidadM2 = this.cantidad_total_xhect / 10000;
      this.densidadAcre = this.cantidad_total_xhect / 2.47105;
    } else {
      this.cantidad_total_xhect = 0;
      this.densidadM2 = 0;
      this.densidadAcre = 0;
    }
  }

  /**
   * Port of PDI.Calibrar(_frame, _distBarras, _areaBlob).
   * Returns detection metadata + binary mask for visualization.
   */
  calibrar(rgba, width, height) {
    this.updateCalibrationGeometry(width, height);
    const { iLowH_amaVerde, iHighH, iLowS, iHighS, iLowV, iHighV } = this.config;

    const frameThr = rgbToHsvInRange(
      rgba,
      width,
      height,
      iLowH_amaVerde,
      iLowS,
      iLowV,
      iHighH,
      iHighS,
      iHighV
    );

    let frameBin = erode3x3(frameThr, width, height, 1);
    frameBin = dilate3x3(frameBin, width, height, 2);

    // Filter out blobs with w < anchoMin or w > 4 * anchoMin (verified from pdi.pyc bytecode!)
    const { components, labels } = findComponents(frameBin, width, height);
    const removeLabels = new Uint8Array(components.length + 1);
    for (const c of components) {
      if (c.w < this.anchoMin || c.w > 4 * this.anchoMin) {
        removeLabels[c.label] = 1;
      }
    }
    for (let i = 0; i < frameBin.length; i++) {
      const lbl = labels[i];
      if (lbl !== 0 && removeLabels[lbl]) {
        frameBin[i] = 0;
      }
    }

    const frameUmb = dilate3x3(frameBin, width, height, 2);
    const { components: finalComponents } = findComponents(frameUmb, width, height);

    const xCentro = Math.trunc(width / 2.0);
    const yCentro = Math.trunc(height / 2.0);
    const xBarritas = Math.trunc(xCentro * this.config.distBarras);

    return {
      mode: 'calibrate',
      mask: frameUmb,
      blobs: finalComponents.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h })),
      overlay: {
        xCentro,
        yCentro,
        xBarritas,
        anchoMin: this.anchoMin,
        distEntreSurcosPX: this.distEntreSurcosPX,
        escalaPXaM: this.escalaPXaM,
      },
    };
  }

  /**
   * Port of PDI.Contar(frame) matching verified pdi.pyc bytecode.
   * Returns boxes, counted events, binary mask, and updated agronomic metrics.
   */
  contar(rgba, width, height, videoTimeSec = 0) {
    this.updateCalibrationGeometry(width, height);
    const { iLowH_verde, iHighH, iLowS, iHighS, iLowV, iHighV, altura, minDist, direction } = this.config;

    const yLine = Math.trunc(height * altura);

    const frameThr = rgbToHsvInRange(
      rgba,
      width,
      height,
      iLowH_verde,
      iLowS,
      iLowV,
      iHighH,
      iHighS,
      iHighV
    );

    let frameBin = erode3x3(frameThr, width, height, 1);
    frameBin = dilate3x3(frameBin, width, height, 3);

    const { components, labels } = findComponents(frameBin, width, height);
    const removeLabels = new Uint8Array(components.length + 1);
    for (const c of components) {
      if (c.w < this.anchoMin) {
        removeLabels[c.label] = 1;
      }
    }
    for (let i = 0; i < frameBin.length; i++) {
      const lbl = labels[i];
      if (lbl !== 0 && removeLabels[lbl]) {
        frameBin[i] = 0;
      }
    }

    frameBin = dilate3x3(frameBin, width, height, 3);
    const frameUmb = erode3x3(frameBin, width, height, 3);

    const { components: contours } = findComponents(frameUmb, width, height);
    const factorPersp = Math.max(0.1, 1 - (0.3 * this.distEntreSurcosPX) / width);

    const renderedBoxes = [];
    let countedThisFrame = 0;
    let initLineY = null;

    const crossedNow = (cy) => (direction === 'down' ? cy >= yLine : cy <= yLine);
    const beforeLine = (cy) => (direction === 'down' ? cy < yLine : cy > yLine);
    const distAheadOfLine = (cy) => (direction === 'down' ? yLine - cy : cy - yLine);

    if (contours.length > 0) {
      if (this.doInitialize) {
        this.bboxesOld = contours.map((c) => [c.x, c.y, c.w, c.h]);
        this.doInitialize = false;
        this.bboxesOld = nonMaxSuppressionFast(this.bboxesOld, 0.9);

        let distNextBlob = 2 * height;
        for (const boxOld of this.bboxesOld) {
          const cy = Math.trunc(boxOld[1] + boxOld[3] / 2);
          const distBlob = distAheadOfLine(cy);
          if (distBlob > 0 && distBlob < distNextBlob) {
            distNextBlob = distBlob;
          }
        }
        if (distNextBlob < 2 * height) {
          initLineY = direction === 'down' ? yLine - distNextBlob : yLine + distNextBlob;
          this.totalM += (distNextBlob * this.escalaPXaM) / factorPersp;
        }
        for (const b of this.bboxesOld) {
          renderedBoxes.push({ x: b[0], y: b[1], w: b[2], h: b[3], status: 'pending' });
        }
      } else {
        this.bboxesNew = contours.map((c) => [c.x, c.y, c.w, c.h]);
        this.bboxesNew = nonMaxSuppressionFast(this.bboxesNew, 0.9);

        if (this.bboxesNew.length > 0) {
          for (const box of this.bboxesNew) {
            const [x, y, w, h] = box;
            const centroidNewX = Math.trunc(x + w / 2);
            const centroidNewY = Math.trunc(y + h / 2);

            if (crossedNow(centroidNewY)) {
              let bbCounted = false;
              let plantsInBox = 0;

              if (this.bboxesOld.length > 0) {
                for (const boxOld of this.bboxesOld) {
                  const centroidOldX = Math.trunc(boxOld[0] + boxOld[2] / 2);
                  const centroidOldY = Math.trunc(boxOld[1] + boxOld[3] / 2);
                  const dx = centroidNewX - centroidOldX;
                  const dy = centroidNewY - centroidOldY;
                  const dist = Math.hypot(dx, dy);

                  if (dist < minDist) {
                    if (crossedNow(centroidNewY) && beforeLine(centroidOldY)) {
                      bbCounted = true;
                      plantsInBox = Math.trunc(h / (3.5 * this.anchoMin)) + 1;
                      this.countTotal += plantsInBox;
                      countedThisFrame += plantsInBox;
                    }
                    break;
                  }
                }

                if (bbCounted) {
                  let distNextBlob = 2 * height;
                  for (const boxNewDist of this.bboxesNew) {
                    const cyDist = Math.trunc(boxNewDist[1] + boxNewDist[3] / 2);
                    const distBlob = distAheadOfLine(cyDist);
                    if (distBlob > 0 && distBlob < distNextBlob) {
                      distNextBlob = distBlob;
                    }
                  }
                  if (distNextBlob < 2 * height) {
                    this.totalM += (distNextBlob * this.escalaPXaM) / factorPersp;
                  }
                  this.events.push({
                    timeSec: videoTimeSec,
                    plants: plantsInBox,
                    total: this.countTotal,
                    x: centroidNewX,
                    y: centroidNewY,
                  });
                }
              }

              renderedBoxes.push({
                x,
                y,
                w,
                h,
                status: bbCounted ? 'just-counted' : 'passed',
                plants: plantsInBox,
              });
            } else {
              renderedBoxes.push({ x, y, w, h, status: 'pending' });
            }
          }
          this.bboxesOld = this.bboxesNew.map((b) => [...b]);
        }
      }
    }

    this.lastEventCount = countedThisFrame;
    this.calculoFinal();

    return {
      mode: 'count',
      mask: frameUmb,
      boxes: renderedBoxes,
      countedThisFrame,
      initLineY,
      metrics: {
        countTotal: this.countTotal,
        totalM: this.totalM,
        cantidad_total_xhect: this.cantidad_total_xhect,
        densidadM2: this.densidadM2,
        densidadAcre: this.densidadAcre,
        activeBlobs: renderedBoxes.length,
        distEntreSurcosPX: this.distEntreSurcosPX,
        anchoMin: this.anchoMin,
      },
      overlay: {
        yLine,
        distEntreSurcosPX: this.distEntreSurcosPX,
      },
    };
  }
}
