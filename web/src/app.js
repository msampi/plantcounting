import { DEFAULT_CONFIG, PDI } from './pdi.js';
import { SyntheticFurrowStream } from './demoVideo.js';

const MAX_PROCESS_DIM = 640;

const els = {
  videoFileInput: document.getElementById('videoFileInput'),
  btnUpload: document.getElementById('btnUpload'),
  btnUploadCenter: document.getElementById('btnUploadCenter'),
  btnDemo: document.getElementById('btnDemo'),
  btnDemoCenter: document.getElementById('btnDemoCenter'),
  btnExportTxt: document.getElementById('btnExportTxt'),

  dropzone: document.getElementById('dropzone'),
  placeholder: document.getElementById('placeholder'),
  canvasesRow: document.getElementById('canvasesRow'),
  outputCanvas: document.getElementById('outputCanvas'),
  maskCanvas: document.getElementById('maskCanvas'),
  maskPane: document.getElementById('maskPane'),
  sourceVideo: document.getElementById('sourceVideo'),

  btnPlayPause: document.getElementById('btnPlayPause'),
  btnStepFrame: document.getElementById('btnStepFrame'),
  btnResetCount: document.getElementById('btnResetCount'),
  seekBar: document.getElementById('seekBar'),
  timeReadout: document.getElementById('timeReadout'),
  playbackSpeed: document.getElementById('playbackSpeed'),
  perfStats: document.getElementById('perfStats'),

  tabCalibrar: document.getElementById('tabCalibrar'),
  tabContar: document.getElementById('tabContar'),

  valCountTotal: document.getElementById('valCountTotal'),
  valTotalM: document.getElementById('valTotalM'),
  valPerHa: document.getElementById('valPerHa'),
  valPerM2: document.getElementById('valPerM2'),
  valPerAcre: document.getElementById('valPerAcre'),
  valBlobs: document.getElementById('valBlobs'),
  valScale: document.getElementById('valScale'),

  sliderDistBarras: document.getElementById('sliderDistBarras'),
  lblDistBarras: document.getElementById('lblDistBarras'),
  sliderAreaBlob: document.getElementById('sliderAreaBlob'),
  lblAreaBlob: document.getElementById('lblAreaBlob'),
  inputDistSurco: document.getElementById('inputDistSurco'),
  inputCantSurcos: document.getElementById('inputCantSurcos'),
  selectRotation: document.getElementById('selectRotation'),
  selectDirection: document.getElementById('selectDirection'),
  chkShowMask: document.getElementById('chkShowMask'),

  sliderLowH: document.getElementById('sliderLowH'),
  lblLowH: document.getElementById('lblLowH'),
  sliderHighH: document.getElementById('sliderHighH'),
  lblHighH: document.getElementById('lblHighH'),
  sliderLowS: document.getElementById('sliderLowS'),
  lblLowS: document.getElementById('lblLowS'),
  sliderLowV: document.getElementById('sliderLowV'),
  lblLowV: document.getElementById('lblLowV'),
  sliderAltura: document.getElementById('sliderAltura'),
  lblAltura: document.getElementById('lblAltura'),
  sliderMinDist: document.getElementById('sliderMinDist'),
  lblMinDist: document.getElementById('lblMinDist'),
  btnRestoreDefaults: document.getElementById('btnRestoreDefaults'),
};

const outCtx = els.outputCanvas.getContext('2d', { willReadFrequently: true });
const maskCtx = els.maskCanvas.getContext('2d', { willReadFrequently: true });
const workCanvas = document.createElement('canvas');
const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

let pdi = new PDI(480, 640);
let mode = 'calibrate'; // 'calibrate' | 'count'
let sourceType = null; // 'video' | 'demo'
let demoStream = null;
let isPlaying = false;
let rafId = null;
let lastRafTs = 0;
let lastVideoTime = -1;
let currentVideoName = 'demo-simulada';
let rotationDeg = 0;
let videoObjectUrl = null;
let smoothedMs = 0;

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function computeProcessingSize(srcW, srcH, rotDeg) {
  const rotatedW = rotDeg === 90 || rotDeg === 270 ? srcH : srcW;
  const rotatedH = rotDeg === 90 || rotDeg === 270 ? srcW : srcH;
  const scale = Math.min(1, MAX_PROCESS_DIM / Math.max(rotatedW, rotatedH));
  return {
    w: Math.max(64, Math.round(rotatedW * scale)),
    h: Math.max(64, Math.round(rotatedH * scale)),
  };
}

function syncCanvasDimensions() {
  let srcW = 480;
  let srcH = 640;
  if (sourceType === 'video' && els.sourceVideo.videoWidth > 0) {
    srcW = els.sourceVideo.videoWidth;
    srcH = els.sourceVideo.videoHeight;
  } else if (sourceType === 'demo' && demoStream) {
    srcW = demoStream.width;
    srcH = demoStream.height;
  }

  const { w, h } = computeProcessingSize(srcW, srcH, rotationDeg);
  if (workCanvas.width !== w || workCanvas.height !== h) {
    workCanvas.width = w;
    workCanvas.height = h;
    els.outputCanvas.width = w;
    els.outputCanvas.height = h;
    els.maskCanvas.width = w;
    els.maskCanvas.height = h;
    pdi.updateCalibrationGeometry(w, h);
    updateSliderLabels();
  }
}

function drawSourceToWorkCanvas(drawable) {
  const w = workCanvas.width;
  const h = workCanvas.height;
  workCtx.save();
  workCtx.clearRect(0, 0, w, h);
  workCtx.translate(w / 2, h / 2);
  workCtx.rotate((rotationDeg * Math.PI) / 180);
  if (rotationDeg === 90 || rotationDeg === 270) {
    workCtx.drawImage(drawable, -h / 2, -w / 2, h, w);
  } else {
    workCtx.drawImage(drawable, -w / 2, -h / 2, w, h);
  }
  workCtx.restore();
}

function renderMaskToCanvas(mask, w, h) {
  if (!els.chkShowMask.checked) return;
  const imgData = maskCtx.createImageData(w, h);
  const data = imgData.data;
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    const v = mask[i];
    data[p] = v ? 64 : 10;
    data[p + 1] = v ? 230 : 14;
    data[p + 2] = v ? 110 : 12;
    data[p + 3] = 255;
  }
  maskCtx.putImageData(imgData, 0, 0);
}

function drawCalibrationOverlay(ctx, w, h, res) {
  const { mask, overlay } = res;

  // Draw contour border pixels directly (matches cv2.drawContours orange outline)
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (mask[idx] === 0) continue;
      if (
        mask[idx - 1] === 0 ||
        mask[idx + 1] === 0 ||
        mask[idx - w] === 0 ||
        mask[idx + w] === 0
      ) {
        const p = idx * 4;
        d[p] = 251;
        d[p + 1] = 146;
        d[p + 2] = 60;
        d[p + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Semi-transparent vertical furrow bars + size calibration boxes
  const { xCentro, yCentro, xBarritas, anchoMin } = overlay;
  ctx.save();
  ctx.globalAlpha = 0.55;

  // Vertical red bars (surco left & right)
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(xCentro - xBarritas, yCentro - 0.25 * yCentro);
  ctx.lineTo(xCentro - xBarritas, yCentro + 0.25 * yCentro);
  ctx.moveTo(xCentro + xBarritas, yCentro - 0.25 * yCentro);
  ctx.lineTo(xCentro + xBarritas, yCentro + 0.25 * yCentro);
  ctx.stroke();

  // Blue size reference squares (matching cv2.rectangle in Calibrar)
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 4;
  ctx.strokeRect(xCentro - xBarritas - anchoMin, yCentro - anchoMin, anchoMin * 2, anchoMin * 2);
  ctx.strokeRect(xCentro + xBarritas - anchoMin, yCentro - anchoMin, anchoMin * 2, anchoMin * 2);

  ctx.restore();

  // Mode badge
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(10, 10, 195, 28);
  ctx.fillStyle = '#fb923c';
  ctx.font = 'bold 13px -apple-system, sans-serif';
  ctx.fillText(`CALIBRAR · ${res.blobs.length} blobs`, 18, 29);
  ctx.restore();
}

function drawCountingOverlay(ctx, w, h, res) {
  const { boxes, overlay, initLineY, metrics } = res;
  const { yLine, distEntreSurcosPX } = overlay;

  // Bounding boxes
  for (const b of boxes) {
    ctx.save();
    if (b.status === 'just-counted') {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      if (b.plants > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px -apple-system, sans-serif';
        ctx.fillText(`+${b.plants}`, b.x + 4, Math.max(16, b.y - 4));
      }
    } else if (b.status === 'passed') {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    } else {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();
  }

  if (initLineY !== null) {
    ctx.save();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, initLineY);
    ctx.lineTo(w, initLineY);
    ctx.stroke();
    ctx.restore();
  }

  // Semi-transparent furrow bars, tripwire line & counter badge (matches pdi.py:170-182)
  ctx.save();
  ctx.globalAlpha = 0.6;

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  const leftBarX = Math.trunc(w / 2) - Math.trunc(distEntreSurcosPX / 2);
  const rightBarX = Math.trunc(w / 2) + Math.trunc(distEntreSurcosPX / 2);
  ctx.beginPath();
  ctx.moveTo(leftBarX, yLine - 28);
  ctx.lineTo(leftBarX, yLine + 28);
  ctx.moveTo(rightBarX, yLine - 28);
  ctx.lineTo(rightBarX, yLine + 28);
  ctx.stroke();

  // Horizontal tripwire line
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, yLine);
  ctx.lineTo(w, yLine);
  ctx.stroke();

  // Bottom counter box
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(Math.trunc(w / 2) - 54, h - 78, 108, 54);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.trunc(w / 2) - 54, h - 78, 108, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(metrics.countTotal), Math.trunc(w / 2), h - 50);
  ctx.restore();
}

function updateMetricsUI(res) {
  if (res.mode === 'calibrate') {
    els.valBlobs.textContent = `Blobs detectados: ${res.blobs.length}`;
    els.valScale.textContent = `Escala: ${(res.overlay.escalaPXaM * 100).toFixed(2)} cm/px`;
  } else {
    const m = res.metrics;
    els.valCountTotal.textContent = String(m.countTotal);
    els.valTotalM.textContent = `${m.totalM.toFixed(2)} m`;
    els.valPerHa.textContent = Math.round(m.cantidad_total_xhect).toLocaleString('es-AR');
    els.valPerM2.textContent = m.densidadM2.toFixed(1);
    els.valPerAcre.textContent = Math.round(m.densidadAcre).toLocaleString('es-AR');
    els.valBlobs.textContent = `Blobs activos: ${m.activeBlobs}`;
    els.valScale.textContent = `Escala: ${(pdi.escalaPXaM * 100).toFixed(2)} cm/px`;
  }
}

function processSingleFrame(drawable, videoTimeSec = 0) {
  syncCanvasDimensions();
  const w = workCanvas.width;
  const h = workCanvas.height;

  drawSourceToWorkCanvas(drawable);
  const frameData = workCtx.getImageData(0, 0, w, h);

  const t0 = performance.now();
  const res =
    mode === 'calibrate'
      ? pdi.calibrar(frameData.data, w, h)
      : pdi.contar(frameData.data, w, h, videoTimeSec);
  const elapsed = performance.now() - t0;
  smoothedMs = smoothedMs === 0 ? elapsed : smoothedMs * 0.85 + elapsed * 0.15;

  outCtx.putImageData(frameData, 0, 0);
  if (mode === 'calibrate') {
    drawCalibrationOverlay(outCtx, w, h, res);
  } else {
    drawCountingOverlay(outCtx, w, h, res);
  }

  renderMaskToCanvas(res.mask, w, h);
  updateMetricsUI(res);

  const fps = smoothedMs > 0 ? Math.min(999, Math.round(1000 / smoothedMs)) : 0;
  const demoNote =
    sourceType === 'demo' && demoStream
      ? ` · Demo real cruzado: ${demoStream.groundTruthCount}`
      : '';
  els.perfStats.textContent = `${w}×${h} · ${smoothedMs.toFixed(1)} ms/frame (~${fps} FPS máx)${demoNote}`;
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function tick(ts) {
  if (!isPlaying) return;

  const dtSec = lastRafTs ? Math.min(0.1, (ts - lastRafTs) / 1000) : 1 / 30;
  lastRafTs = ts;

  if (sourceType === 'demo' && demoStream) {
    const speed = parseFloat(els.playbackSpeed.value) || 1;
    demoStream.step(dtSec * speed);
    const frameCanvas = demoStream.render();
    processSingleFrame(frameCanvas, ts / 1000);
    els.timeReadout.textContent = 'Demo en vivo';
  } else if (sourceType === 'video') {
    const video = els.sourceVideo;
    if (video.ended) {
      isPlaying = false;
      els.btnPlayPause.textContent = '▶ Reproducir';
      stopLoop();
      return;
    }
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      processSingleFrame(video, video.currentTime);
      if (Number.isFinite(video.duration) && video.duration > 0) {
        els.seekBar.value = String((video.currentTime / video.duration) * 100);
        els.timeReadout.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
      }
    }
  }

  rafId = requestAnimationFrame(tick);
}

function renderCurrentStaticFrame() {
  if (sourceType === 'demo' && demoStream) {
    processSingleFrame(demoStream.render(), 0);
  } else if (sourceType === 'video' && els.sourceVideo.readyState >= 2) {
    processSingleFrame(els.sourceVideo, els.sourceVideo.currentTime);
  }
}

function setMode(nextMode) {
  mode = nextMode;
  els.tabCalibrar.classList.toggle('active', mode === 'calibrate');
  els.tabContar.classList.toggle('active', mode === 'count');
  if (mode === 'count') {
    pdi.doInitialize = true;
    pdi.bboxesOld = [];
  }
  if (!isPlaying) {
    renderCurrentStaticFrame();
  }
}

function activateStageUI() {
  els.placeholder.style.display = 'none';
  els.canvasesRow.classList.add('active');
  els.btnPlayPause.disabled = false;
  els.btnStepFrame.disabled = false;
  els.btnResetCount.disabled = false;
  els.btnExportTxt.disabled = false;
  els.seekBar.disabled = sourceType !== 'video';
}

function loadVideoFile(file) {
  if (!file) return;
  stopLoop();
  isPlaying = false;
  sourceType = 'video';
  demoStream = null;
  currentVideoName = file.name;
  lastVideoTime = -1;

  if (videoObjectUrl) {
    URL.revokeObjectURL(videoObjectUrl);
  }
  videoObjectUrl = URL.createObjectURL(file);

  const video = els.sourceVideo;
  video.src = videoObjectUrl;
  video.playbackRate = parseFloat(els.playbackSpeed.value) || 1;
  video.load();

  video.onloadeddata = () => {
    pdi.reset();
    activateStageUI();
    els.btnPlayPause.textContent = '▶ Reproducir';
    els.seekBar.value = '0';
    els.timeReadout.textContent = `00:00 / ${formatTime(video.duration)}`;
    syncCanvasDimensions();
    renderCurrentStaticFrame();
  };
}

function startDemoMode() {
  stopLoop();
  sourceType = 'demo';
  currentVideoName = 'demo-simulada';
  demoStream = new SyntheticFurrowStream(480, 640);
  pdi.reset();
  activateStageUI();
  syncCanvasDimensions();

  // Default to count mode so user sees plants counted immediately!
  setMode('count');
  isPlaying = true;
  lastRafTs = 0;
  els.btnPlayPause.textContent = '⏸ Pausar';
  rafId = requestAnimationFrame(tick);
}

function togglePlayPause() {
  if (!sourceType) return;

  if (sourceType === 'video') {
    const video = els.sourceVideo;
    if (isPlaying) {
      video.pause();
      isPlaying = false;
      els.btnPlayPause.textContent = '▶ Reproducir';
      stopLoop();
    } else {
      if (video.ended) {
        video.currentTime = 0;
        pdi.reset();
      }
      video.playbackRate = parseFloat(els.playbackSpeed.value) || 1;
      video.play();
      isPlaying = true;
      lastRafTs = 0;
      els.btnPlayPause.textContent = '⏸ Pausar';
      rafId = requestAnimationFrame(tick);
    }
  } else if (sourceType === 'demo') {
    if (isPlaying) {
      isPlaying = false;
      els.btnPlayPause.textContent = '▶ Reproducir';
      stopLoop();
    } else {
      isPlaying = true;
      lastRafTs = 0;
      els.btnPlayPause.textContent = '⏸ Pausar';
      rafId = requestAnimationFrame(tick);
    }
  }
}

function stepOneFrame() {
  if (!sourceType) return;
  if (isPlaying) togglePlayPause();

  if (sourceType === 'demo' && demoStream) {
    demoStream.step(1 / 30);
    processSingleFrame(demoStream.render(), performance.now() / 1000);
  } else if (sourceType === 'video') {
    const video = els.sourceVideo;
    const nextTime = Math.min(video.duration || 0, video.currentTime + 1 / 30);
    video.currentTime = nextTime;
    video.onseeked = () => {
      video.onseeked = null;
      lastVideoTime = video.currentTime;
      processSingleFrame(video, video.currentTime);
      if (video.duration > 0) {
        els.seekBar.value = String((video.currentTime / video.duration) * 100);
        els.timeReadout.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
      }
    };
  }
}

function updateSliderLabels() {
  els.lblDistBarras.textContent = `${Math.round(pdi.config.distBarras * 100)}%`;
  els.lblAreaBlob.textContent = `${pdi.config.areaBlob.toFixed(2)} (${pdi.anchoMin} px)`;
  els.lblLowH.textContent = String(pdi.config.iLowH_verde);
  els.lblHighH.textContent = String(pdi.config.iHighH);
  els.lblLowS.textContent = String(pdi.config.iLowS);
  els.lblLowV.textContent = String(pdi.config.iLowV);
  els.lblAltura.textContent = `${Math.round(pdi.config.altura * 100)}%`;
  els.lblMinDist.textContent = `${pdi.config.minDist} px`;
}

function applyControlsToPdi() {
  pdi.updateConfig({
    distBarras: parseFloat(els.sliderDistBarras.value),
    areaBlob: parseFloat(els.sliderAreaBlob.value),
    distEntreSurcosCM: Math.max(10, parseFloat(els.inputDistSurco.value) || 53),
    cantSurcosVisibles: Math.max(1, parseInt(els.inputCantSurcos.value, 10) || 2),
    direction: els.selectDirection.value,
    iLowH_verde: parseInt(els.sliderLowH.value, 10),
    iHighH: parseInt(els.sliderHighH.value, 10),
    iLowS: parseInt(els.sliderLowS.value, 10),
    iLowV: parseInt(els.sliderLowV.value, 10),
    altura: parseFloat(els.sliderAltura.value),
    minDist: parseInt(els.sliderMinDist.value, 10),
  });
  updateSliderLabels();
  if (!isPlaying && sourceType) {
    renderCurrentStaticFrame();
  }
}

function exportTxtReport() {
  const now = new Date();
  const lines = [
    '** Informes de Conteos realizados (Web PoC - Motor PlantCensus v2.1) **',
    '',
    `Archivo / Fuente: ${currentVideoName}`,
    `Fecha del conteo: ${now.toISOString()}`,
    `Distancia entre surcos: ${pdi.config.distEntreSurcosCM} centímetros`,
    `Surcos visibles: ${pdi.config.cantSurcosVisibles}`,
    `Cantidad de Plantas total: ${pdi.countTotal}`,
    `Cantidad de metros totales: ${pdi.totalM.toFixed(2)} metros`,
    `Cantidad de Plantas por Hectárea: ${Math.round(pdi.cantidad_total_xhect)}`,
    `Cantidad de Plantas por Metros²: ${pdi.densidadM2.toFixed(2)}`,
    `Cantidad de Plantas por Acre: ${Math.round(pdi.densidadAcre)}`,
    '',
    `Parámetros HSV (Contar): H=[${pdi.config.iLowH_verde}, ${pdi.config.iHighH}], S=[${pdi.config.iLowS}, 255], V=[${pdi.config.iLowV}, 255]`,
    `Calibración: distBarras=${pdi.config.distBarras}, areaBlob=${pdi.config.areaBlob}, anchoMin=${pdi.anchoMin}px`,
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${now.toISOString().slice(0, 10)}-Reporte-PlantCensus.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// Event bindings
els.btnUpload.addEventListener('click', () => els.videoFileInput.click());
els.btnUploadCenter.addEventListener('click', () => els.videoFileInput.click());
els.videoFileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) loadVideoFile(file);
  e.target.value = '';
});

els.btnDemo.addEventListener('click', startDemoMode);
els.btnDemoCenter.addEventListener('click', startDemoMode);
els.btnPlayPause.addEventListener('click', togglePlayPause);
els.btnStepFrame.addEventListener('click', stepOneFrame);
els.btnExportTxt.addEventListener('click', exportTxtReport);

els.btnResetCount.addEventListener('click', () => {
  pdi.reset();
  if (sourceType === 'demo' && demoStream) {
    demoStream.groundTruthCount = 0;
  }
  els.valCountTotal.textContent = '0';
  els.valTotalM.textContent = '0.00 m';
  els.valPerHa.textContent = '0';
  els.valPerM2.textContent = '0.0';
  els.valPerAcre.textContent = '0';
  if (!isPlaying && sourceType) {
    renderCurrentStaticFrame();
  }
});

els.tabCalibrar.addEventListener('click', () => setMode('calibrate'));
els.tabContar.addEventListener('click', () => setMode('count'));

els.seekBar.addEventListener('input', () => {
  if (sourceType !== 'video') return;
  const video = els.sourceVideo;
  if (!Number.isFinite(video.duration) || video.duration <= 0) return;
  const targetTime = (parseFloat(els.seekBar.value) / 100) * video.duration;
  video.currentTime = targetTime;
  pdi.doInitialize = true;
  pdi.bboxesOld = [];
  video.onseeked = () => {
    video.onseeked = null;
    lastVideoTime = video.currentTime;
    processSingleFrame(video, video.currentTime);
    els.timeReadout.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
  };
});

els.playbackSpeed.addEventListener('change', () => {
  if (sourceType === 'video') {
    els.sourceVideo.playbackRate = parseFloat(els.playbackSpeed.value) || 1;
  }
});

els.selectRotation.addEventListener('change', () => {
  rotationDeg = parseInt(els.selectRotation.value, 10) || 0;
  pdi.doInitialize = true;
  pdi.bboxesOld = [];
  if (sourceType) {
    syncCanvasDimensions();
    if (!isPlaying) renderCurrentStaticFrame();
  }
});

els.chkShowMask.addEventListener('change', () => {
  els.maskPane.classList.toggle('visible', els.chkShowMask.checked);
  if (!isPlaying && sourceType) renderCurrentStaticFrame();
});

[
  els.sliderDistBarras,
  els.sliderAreaBlob,
  els.inputDistSurco,
  els.inputCantSurcos,
  els.selectDirection,
  els.sliderLowH,
  els.sliderHighH,
  els.sliderLowS,
  els.sliderLowV,
  els.sliderAltura,
  els.sliderMinDist,
].forEach((ctrl) => ctrl.addEventListener('input', applyControlsToPdi));

els.btnRestoreDefaults.addEventListener('click', () => {
  els.sliderDistBarras.value = String(DEFAULT_CONFIG.distBarras);
  els.sliderAreaBlob.value = String(DEFAULT_CONFIG.areaBlob);
  els.inputDistSurco.value = String(DEFAULT_CONFIG.distEntreSurcosCM);
  els.inputCantSurcos.value = String(DEFAULT_CONFIG.cantSurcosVisibles);
  els.selectDirection.value = DEFAULT_CONFIG.direction;
  els.sliderLowH.value = String(DEFAULT_CONFIG.iLowH_verde);
  els.sliderHighH.value = String(DEFAULT_CONFIG.iHighH);
  els.sliderLowS.value = String(DEFAULT_CONFIG.iLowS);
  els.sliderLowV.value = String(DEFAULT_CONFIG.iLowV);
  els.sliderAltura.value = String(DEFAULT_CONFIG.altura);
  els.sliderMinDist.value = String(DEFAULT_CONFIG.minDist);
  applyControlsToPdi();
});

// Drag & drop video upload
els.dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.dropzone.classList.add('dragover');
});

els.dropzone.addEventListener('dragleave', () => {
  els.dropzone.classList.remove('dragover');
});

els.dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  els.dropzone.classList.remove('dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file && file.type.startsWith('video/')) {
    loadVideoFile(file);
  }
});

// Initial labels
updateSliderLabels();
