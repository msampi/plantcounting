import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  useCameraPermission,
  useFrameProcessor,
} from 'react-native-vision-camera';
import { useResizePlugin } from 'vision-camera-resize-plugin';
import { useRunOnJS, useSharedValue } from 'react-native-worklets-core';
import { CameraOverlay } from '../components/CameraOverlay';
import { CustomText } from '../components/CustomText';
import {
  computeCalibrationGeometry,
  createTrackerState,
  medianSeparationPx,
  PDI_LEGACY_CONSTANTS,
  type TrackerState,
} from '../engine/pdiMath';
import { getUprightRotation, processRgbFrameWithOpenCV } from '../engine/pdiOpenCV';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import {
  EMPTY_METRICS,
  EMPTY_PLANT_LOG,
  type CalibrationValues,
  type CountMetrics,
  type DebugSettings,
  type FrameOverlayState,
  type GpsCoords,
  type PlantLog,
} from '../types/app';

declare const global: {
  __pcTracker?: TrackerState & { _token: number; _logKey: string };
};

function parsePlantLog(json: string | null): PlantLog {
  if (!json) {
    return EMPTY_PLANT_LOG;
  }
  try {
    return JSON.parse(json) as PlantLog;
  } catch {
    return EMPTY_PLANT_LOG;
  }
}

const PROC_WIDTH = PDI_LEGACY_CONSTANTS.PROCESS_WIDTH;
const PROC_HEIGHT = PDI_LEGACY_CONSTANTS.PROCESS_HEIGHT;
const IS_IOS = Platform.OS === 'ios';

interface ProcessScreenProps {
  strings: AppStrings;
  calibration: CalibrationValues;
  distEntreSurcosCM: number;
  isCameraPlaying: boolean;
  isCounting: boolean;
  gps: GpsCoords;
  debugSettings: DebugSettings;
  onChangeCalibration: (next: CalibrationValues) => void;
  onChangeDebugSettings: (next: DebugSettings) => void;
  onToggleCamera: () => void;
  onToggleCount: (latestMetrics: CountMetrics, plantLog: PlantLog) => void;
  onMetricsUpdate: (metrics: CountMetrics) => void;
}

function makeIdleOverlay(
  calibration: CalibrationValues,
  distEntreSurcosCM: number,
): FrameOverlayState {
  const geom = computeCalibrationGeometry(
    PROC_WIDTH,
    PROC_HEIGHT,
    calibration.distanceSlider / 100,
    calibration.sizeSlider,
    distEntreSurcosCM,
    calibration.readingAreaSlider / 100,
  );
  return {
    mode: 'calibrate',
    width: PROC_WIDTH,
    height: PROC_HEIGHT,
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
    boxes: [],
    contours: [],
    metrics: { ...EMPTY_METRICS },
    fps: 0,
  };
}

export function ProcessScreen({
  strings,
  calibration,
  distEntreSurcosCM,
  isCameraPlaying,
  isCounting,
  gps,
  debugSettings,
  onChangeCalibration,
  onToggleCamera,
  onToggleCount,
  onMetricsUpdate,
}: ProcessScreenProps) {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  // Lock 4:3 aspect ratio matching 480x640 processing buffer so Camera preview & SVG overlay align 1:1
  const format = useCameraFormat(device, [
    { videoAspectRatio: 4 / 3 },
    { videoResolution: { width: 640, height: 480 } },
    { fps: 30 },
  ]);
  const { resize } = useResizePlugin();

  const [overlay, setOverlay] = useState<FrameOverlayState>(() =>
    makeIdleOverlay(calibration, distEntreSurcosCM),
  );
  const latestMetricsRef = useRef<CountMetrics>(overlay.metrics);
  const latestPlantLogRef = useRef<string | null>(null);

  // Worklet-readable shared values so slider drags never tear down the camera session
  const modeSV = useSharedValue<'calibrate' | 'count'>(isCounting ? 'count' : 'calibrate');
  const distNormSV = useSharedValue<number>(calibration.distanceSlider / 100);
  const readingAreaNormSV = useSharedValue<number>(calibration.readingAreaSlider / 100);
  const areaBlobSV = useSharedValue<number>(calibration.sizeSlider);
  const surcoCmSV = useSharedValue<number>(distEntreSurcosCM);
  const lowHCalSV = useSharedValue<number>(debugSettings.lowHCalibrate);
  const lowHCountSV = useSharedValue<number>(debugSettings.lowHCount);
  const highHSV = useSharedValue<number>(debugSettings.highH);
  const lowSSV = useSharedValue<number>(debugSettings.lowS);
  const lowVSV = useSharedValue<number>(debugSettings.lowV);
  const showMaskSV = useSharedValue<boolean>(debugSettings.showMask);
  const splitMergedSV = useSharedValue<boolean>(debugSettings.splitMergedPlants);
  const rotOverrideSV = useSharedValue<DebugSettings['rotationOverride']>(
    debugSettings.rotationOverride,
  );
  // Incrementing this integer resets the worklet-local plain JS tracker state cleanly
  const resetTokenSV = useSharedValue<number>(0);
  const lastFrameTsSV = useSharedValue<number>(0);
  const lastUiPushTsSV = useSharedValue<number>(0);

  useEffect(() => {
    // Reset before switching mode so no frame is counted on the previous tracker
    if (isCounting) {
      resetTokenSV.value = resetTokenSV.value + 1;
      latestMetricsRef.current = { ...EMPTY_METRICS };
      latestPlantLogRef.current = null;
    }
    modeSV.value = isCounting ? 'count' : 'calibrate';
  }, [isCounting, modeSV, resetTokenSV]);

  useEffect(() => {
    distNormSV.value = calibration.distanceSlider / 100;
    readingAreaNormSV.value = calibration.readingAreaSlider / 100;
    areaBlobSV.value = calibration.sizeSlider;
    surcoCmSV.value = distEntreSurcosCM;
  }, [calibration, distEntreSurcosCM, distNormSV, readingAreaNormSV, areaBlobSV, surcoCmSV]);

  useEffect(() => {
    lowHCalSV.value = debugSettings.lowHCalibrate;
    lowHCountSV.value = debugSettings.lowHCount;
    highHSV.value = debugSettings.highH;
    lowSSV.value = debugSettings.lowS;
    lowVSV.value = debugSettings.lowV;
    showMaskSV.value = debugSettings.showMask;
    splitMergedSV.value = debugSettings.splitMergedPlants;
    rotOverrideSV.value = debugSettings.rotationOverride;
  }, [
    debugSettings,
    lowHCalSV,
    lowHCountSV,
    highHSV,
    lowSSV,
    lowVSV,
    showMaskSV,
    splitMergedSV,
    rotOverrideSV,
  ]);

  const pushOverlayToJS = useRunOnJS(
    (next: FrameOverlayState) => {
      const m = next?.metrics;
      const safeMetrics: CountMetrics = {
        countTotal: typeof m?.countTotal === 'number' && Number.isFinite(m.countTotal) ? m.countTotal : 0,
        totalM: typeof m?.totalM === 'number' && Number.isFinite(m.totalM) ? m.totalM : 0,
        cantidadTotalXHect:
          typeof m?.cantidadTotalXHect === 'number' && Number.isFinite(m.cantidadTotalXHect)
            ? m.cantidadTotalXHect
            : 0,
        densidadM2: typeof m?.densidadM2 === 'number' && Number.isFinite(m.densidadM2) ? m.densidadM2 : 0,
        densidadAcre:
          typeof m?.densidadAcre === 'number' && Number.isFinite(m.densidadAcre) ? m.densidadAcre : 0,
        superficieM2:
          typeof m?.superficieM2 === 'number' && Number.isFinite(m.superficieM2) ? m.superficieM2 : 0,
      };
      if (typeof next?.plantLogJson === 'string') {
        latestPlantLogRef.current = next.plantLogJson;
      }
      const safeOverlay: FrameOverlayState = { ...next, metrics: safeMetrics };
      latestMetricsRef.current = safeMetrics;
      setOverlay(safeOverlay);
      if (safeOverlay.mode === 'count') {
        onMetricsUpdate(safeMetrics);
      }
    },
    [onMetricsUpdate],
  );

  const frameProcessor = useFrameProcessor(
    (frame) => {
      'worklet';
      const now = Date.now();
      const prev = lastFrameTsSV.value;
      const fps = prev > 0 && now > prev ? Math.round(1000 / (now - prev)) : 0;
      lastFrameTsSV.value = now;

      const rotation = getUprightRotation(
        frame.width,
        frame.height,
        frame.orientation,
        rotOverrideSV.value,
        IS_IOS,
      );
      const swapsAxes = rotation === '90deg' || rotation === '270deg';

      // vision-camera-resize-plugin scales BEFORE rotating, so pass 640x480 when rotating 90/270
      const rgb = resize(frame, {
        scale: swapsAxes
          ? { width: PROC_HEIGHT, height: PROC_WIDTH }
          : { width: PROC_WIDTH, height: PROC_HEIGHT },
        rotation,
        pixelFormat: 'rgb',
        dataType: 'uint8',
      });

      // Keep tracker as a plain JS object on the worklet runtime (avoids JSI Proxy self-overwrite)
      const token = resetTokenSV.value;
      if (!global.__pcTracker || global.__pcTracker._token !== token) {
        const fresh = createTrackerState();
        global.__pcTracker = {
          doInitialize: fresh.doInitialize,
          bboxesOld: fresh.bboxesOld,
          tracks: fresh.tracks,
          nextTrackId: fresh.nextTrackId,
          countTotal: fresh.countTotal,
          totalM: fresh.totalM,
          cantidadTotalXHect: fresh.cantidadTotalXHect,
          densidadM2: fresh.densidadM2,
          densidadAcre: fresh.densidadAcre,
          superficieM2: fresh.superficieM2,
          odoPx: fresh.odoPx,
          maxOdoPx: fresh.maxOdoPx,
          speedPx: fresh.speedPx,
          blindFrames: fresh.blindFrames,
          estimatedPx: fresh.estimatedPx,
          sepAll: fresh.sepAll,
          sepTop: fresh.sepTop,
          sepBottom: fresh.sepBottom,
          scaleMPerPx: fresh.scaleMPerPx,
          plants: fresh.plants,
          _token: token,
          _logKey: '',
        };
      }

      const result = processRgbFrameWithOpenCV(
        rgb,
        {
          width: PROC_WIDTH,
          height: PROC_HEIGHT,
          mode: modeSV.value,
          distBarrasNormalized: distNormSV.value,
          readingAreaNormalized: readingAreaNormSV.value,
          areaBlob: areaBlobSV.value,
          distEntreSurcosCM: surcoCmSV.value,
          lowHCalibrate: lowHCalSV.value,
          lowHCount: lowHCountSV.value,
          highH: highHSV.value,
          lowS: lowSSV.value,
          lowV: lowVSV.value,
          showMask: showMaskSV.value,
          splitMergedPlants: splitMergedSV.value,
        },
        global.__pcTracker,
        fps,
      );
      result.debugFrameInfo = `${frame.width}x${frame.height} ${frame.orientation} -> ${rotation}`;

      // Throttle JS overlay updates to ~18fps while OpenCV tracks every single frame
      if (now - lastUiPushTsSV.value >= 55) {
        lastUiPushTsSV.value = now;
        // The whole log travels as one string, and only when it changed since the last push
        const tracker = global.__pcTracker;
        const logKey = `${tracker.plants.length}/${tracker.estimatedPx}/${tracker.scaleMPerPx}`;
        if (result.mode === 'count' && tracker._logKey !== logKey) {
          tracker._logKey = logKey;
          result.plantLogJson = JSON.stringify({
            estimatedPx: tracker.estimatedPx,
            cmPerPx: tracker.scaleMPerPx * 100,
            barsCmPerPx: surcoCmSV.value / result.distEntreSurcosPX,
            separationPx: medianSeparationPx(tracker.sepAll),
            separationTopPx: medianSeparationPx(tracker.sepTop),
            separationBottomPx: medianSeparationPx(tracker.sepBottom),
            plants: tracker.plants,
          });
        }
        pushOverlayToJS(result);
      }
    },
    [
      resize,
      modeSV,
      distNormSV,
      readingAreaNormSV,
      areaBlobSV,
      surcoCmSV,
      lowHCalSV,
      lowHCountSV,
      highHSV,
      lowSSV,
      lowVSV,
      showMaskSV,
      splitMergedSV,
      rotOverrideSV,
      resetTokenSV,
      lastFrameTsSV,
      lastUiPushTsSV,
      pushOverlayToJS,
    ],
  );

  const handleRequestCameraPermission = useCallback(async () => {
    try {
      const granted = await requestPermission();
      if (!granted) {
        await Linking.openSettings();
      }
      return granted;
    } catch {
      await Linking.openSettings();
      return false;
    }
  }, [requestPermission]);

  const handleToggleCameraPress = useCallback(async () => {
    if (!isCameraPlaying && !hasPermission) {
      // Always enter the playing state afterwards so a denial is not silent:
      // the camera area can show the grant/settings empty state instead of
      // looking like the start button did nothing.
      try {
        await requestPermission();
      } catch {
        // System prompt can fail if the user previously denied the permission.
      }
    }
    onToggleCamera();
  }, [isCameraPlaying, hasPermission, requestPermission, onToggleCamera]);

  const handleToggleCountPress = useCallback(() => {
    onToggleCount(latestMetricsRef.current, parsePlantLog(latestPlantLogRef.current));
  }, [onToggleCount]);

  return (
    <View style={styles.root}>
      {/* Top 75%: Camera viewport with #009900 legacy idle background */}
      <View style={styles.cameraArea}>
        {isCameraPlaying && device && hasPermission ? (
          <>
            <Camera
              style={StyleSheet.absoluteFill}
              device={device}
              format={format}
              isActive={isCameraPlaying}
              pixelFormat="yuv"
              frameProcessor={frameProcessor}
              resizeMode="cover"
            />
            {debugSettings.showMask && overlay.maskBase64 ? (
              <Image
                source={{ uri: `data:image/jpeg;base64,${overlay.maskBase64}` }}
                style={[StyleSheet.absoluteFill, styles.maskOverlay]}
                resizeMode="cover"
              />
            ) : null}
            <CameraOverlay overlay={overlay} />
          </>
        ) : isCameraPlaying && !hasPermission ? (
          <View style={styles.permissionBox}>
            <CustomText style={styles.permissionText}>{strings.process.cameraPermissionTitle}</CustomText>
            <CustomText style={styles.permissionBody}>{strings.process.cameraPermissionBody}</CustomText>
            <TouchableOpacity style={styles.permissionBtn} onPress={handleRequestCameraPermission}>
              <CustomText style={styles.permissionBtnText}>{strings.process.grantPermission}</CustomText>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openSettings()}>
              <CustomText style={styles.settingsLink}>{strings.process.openSettings}</CustomText>
            </TouchableOpacity>
          </View>
        ) : isCameraPlaying && !device ? (
          <View style={styles.permissionBox}>
            <CustomText style={styles.permissionText}>{strings.process.noCameraDevice}</CustomText>
          </View>
        ) : null}

        {!isCameraPlaying ? (
          <View style={styles.idleScene} pointerEvents="none">
            <View style={styles.idleMark}>
              <View style={styles.idleLens} />
            </View>
            <CustomText style={styles.idleTitle}>{strings.process.cameraIdleTitle}</CustomText>
            <CustomText style={styles.idleBody}>{strings.process.cameraIdleBody}</CustomText>
          </View>
        ) : null}

        <View style={styles.gpsChip} pointerEvents="none">
          <CustomText style={styles.gpsKicker}>GPS</CustomText>
          {strings.process
            .gpsLabel(gps.lat, gps.lon)
            .split('\n')
            .map((line, index) => (
              <CustomText key={index} style={styles.gpsCoord}>
                {line}
              </CustomText>
            ))}
        </View>

        {isCounting ? (
          <View style={styles.countAnchor} pointerEvents="none">
            <View style={styles.countChip}>
              <CustomText style={styles.countValue}>{overlay.metrics.countTotal}</CustomText>
              <CustomText style={styles.countLabel}>{strings.process.plantsChip}</CustomText>
            </View>
          </View>
        ) : null}
      </View>

      <View style={[styles.controlsArea, isCounting && styles.controlsAreaCounting]}>
        {!isCounting ? (
          <>
            <View style={styles.sliderBlock}>
              <View style={styles.sliderTop}>
                <CustomText style={styles.sliderLabel}>{strings.process.setDistance}</CustomText>
                <CustomText style={styles.sliderValue}>{calibration.distanceSlider}</CustomText>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={1}
                maximumValue={100}
                step={1}
                value={calibration.distanceSlider}
                minimumTrackTintColor={COLORS.primary}
                maximumTrackTintColor="#D7DFD8"
                thumbTintColor={COLORS.primary}
                onValueChange={(value) =>
                  onChangeCalibration({
                    ...calibration,
                    distanceSlider: Math.round(value),
                  })
                }
              />
            </View>

            <View style={styles.sliderBlock}>
              <View style={styles.sliderTop}>
                <CustomText style={styles.sliderLabel}>{strings.process.setReadingArea}</CustomText>
                <CustomText style={styles.sliderValue}>{`${calibration.readingAreaSlider}%`}</CustomText>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={10}
                maximumValue={100}
                step={1}
                value={calibration.readingAreaSlider}
                minimumTrackTintColor={COLORS.primary}
                maximumTrackTintColor="#D7DFD8"
                thumbTintColor={COLORS.primary}
                onValueChange={(value) =>
                  onChangeCalibration({
                    ...calibration,
                    readingAreaSlider: Math.round(value),
                  })
                }
              />
            </View>

            <View style={styles.sliderBlock}>
              <View style={styles.sliderTop}>
                <CustomText style={styles.sliderLabel}>{strings.process.setSize}</CustomText>
                <CustomText style={styles.sliderValue}>{calibration.sizeSlider.toFixed(2)}</CustomText>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={0.25}
                maximumValue={3.0}
                step={0.05}
                value={calibration.sizeSlider}
                minimumTrackTintColor={COLORS.primary}
                maximumTrackTintColor="#D7DFD8"
                thumbTintColor={COLORS.primary}
                onValueChange={(value) =>
                  onChangeCalibration({
                    ...calibration,
                    sizeSlider: Number(value.toFixed(2)),
                  })
                }
              />
            </View>
          </>
        ) : null}

        <View style={[styles.buttonsRow, isCounting && styles.buttonsRowCounting]}>
          <TouchableOpacity
            style={styles.quietBtn}
            onPress={handleToggleCameraPress}
            activeOpacity={0.8}
          >
            <CustomText style={styles.quietBtnText} numberOfLines={2}>
              {isCameraPlaying ? strings.process.stopCamera : strings.process.startCamera}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, !isCameraPlaying && styles.primaryBtnDisabled]}
            disabled={!isCameraPlaying}
            onPress={handleToggleCountPress}
            activeOpacity={0.8}
          >
            <CustomText
              style={[styles.primaryBtnText, !isCameraPlaying && styles.primaryBtnTextDisabled]}
              numberOfLines={2}
            >
              {isCounting ? strings.process.finishCounting : strings.process.count}
            </CustomText>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  cameraArea: {
    flex: 1,
    backgroundColor: COLORS.cameraIdleBg,
    overflow: 'hidden',
    position: 'relative',
  },
  maskOverlay: {
    opacity: 0.48,
  },
  idleScene: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  idleMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  idleLens: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  idleTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  idleBody: {
    marginTop: 6,
    maxWidth: 230,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
  },
  gpsChip: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(8, 18, 12, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  gpsKicker: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
  },
  gpsCoord: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  countAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 28,
    alignItems: 'center',
  },
  countChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 18, 12, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  countValue: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '600',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  countLabel: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 14,
  },
  permissionBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  permissionText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  permissionBody: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  permissionBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  permissionBtnText: {
    color: COLORS.greenInk,
    fontSize: 16,
    fontWeight: '700',
  },
  settingsLink: {
    color: '#FFFFFF',
    textDecorationLine: 'underline',
    fontSize: 15,
  },
  controlsArea: {
    marginTop: -18,
    backgroundColor: COLORS.sheet,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    shadowColor: '#08140C',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
    zIndex: 2,
  },
  controlsAreaCounting: {
    paddingTop: 10,
  },
  sliderBlock: {
    marginBottom: 1,
  },
  sliderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sliderLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#24362B',
  },
  sliderValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.greenInk,
    fontVariant: ['tabular-nums'],
  },
  slider: {
    width: '100%',
    height: 25,
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  buttonsRowCounting: {
    marginTop: 0,
  },
  quietBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.greenSoft,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  quietBtnText: {
    color: COLORS.greenInk,
    fontSize: 15.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  primaryBtnDisabled: {
    backgroundColor: COLORS.disabledBg,
  },
  primaryBtnText: {
    color: COLORS.greenInk,
    fontSize: 15.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtnTextDisabled: {
    color: COLORS.disabledText,
  },
});
