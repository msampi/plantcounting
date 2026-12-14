import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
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
import {
  computeCalibrationGeometry,
  createTrackerState,
  PDI_LEGACY_CONSTANTS,
  type TrackerState,
} from '../engine/pdiMath';
import { getUprightRotation, processRgbFrameWithOpenCV } from '../engine/pdiOpenCV';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import {
  EMPTY_METRICS,
  type CalibrationValues,
  type CountMetrics,
  type DebugSettings,
  type FrameOverlayState,
  type GpsCoords,
} from '../types/app';

declare const global: {
  __pcTracker?: TrackerState & { _token: number };
};

const PROC_WIDTH = PDI_LEGACY_CONSTANTS.PROCESS_WIDTH;
const PROC_HEIGHT = PDI_LEGACY_CONSTANTS.PROCESS_HEIGHT;
const IS_IOS = Platform.OS === 'ios';

const ROTATION_OPTIONS: DebugSettings['rotationOverride'][] = [
  'auto',
  '0deg',
  '90deg',
  '180deg',
  '270deg',
];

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
  onToggleCount: (latestMetrics: CountMetrics) => void;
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
  );
  return {
    mode: 'calibrate',
    width: PROC_WIDTH,
    height: PROC_HEIGHT,
    yLine: geom.yLine,
    xCentro: geom.xCentro,
    yCentro: geom.yCentro,
    xBarritas: geom.xBarritas,
    anchoMin: geom.anchoMin,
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
  onChangeDebugSettings,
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

  const [debugOpen, setDebugOpen] = useState(false);
  const [overlay, setOverlay] = useState<FrameOverlayState>(() =>
    makeIdleOverlay(calibration, distEntreSurcosCM),
  );
  const latestMetricsRef = useRef<CountMetrics>(overlay.metrics);

  // Worklet-readable shared values so slider drags never tear down the camera session
  const modeSV = useSharedValue<'calibrate' | 'count'>(isCounting ? 'count' : 'calibrate');
  const distNormSV = useSharedValue<number>(calibration.distanceSlider / 100);
  const areaBlobSV = useSharedValue<number>(calibration.sizeSlider);
  const surcoCmSV = useSharedValue<number>(distEntreSurcosCM);
  const lowHCalSV = useSharedValue<number>(debugSettings.lowHCalibrate);
  const lowHCountSV = useSharedValue<number>(debugSettings.lowHCount);
  const highHSV = useSharedValue<number>(debugSettings.highH);
  const lowSSV = useSharedValue<number>(debugSettings.lowS);
  const lowVSV = useSharedValue<number>(debugSettings.lowV);
  const showMaskSV = useSharedValue<boolean>(debugSettings.showMask);
  const rotOverrideSV = useSharedValue<DebugSettings['rotationOverride']>(
    debugSettings.rotationOverride,
  );
  // Incrementing this integer resets the worklet-local plain JS tracker state cleanly
  const resetTokenSV = useSharedValue<number>(0);
  const lastFrameTsSV = useSharedValue<number>(0);
  const lastUiPushTsSV = useSharedValue<number>(0);

  useEffect(() => {
    modeSV.value = isCounting ? 'count' : 'calibrate';
    if (isCounting) {
      resetTokenSV.value = resetTokenSV.value + 1;
      latestMetricsRef.current = { ...EMPTY_METRICS };
    }
  }, [isCounting, modeSV, resetTokenSV]);

  useEffect(() => {
    distNormSV.value = calibration.distanceSlider / 100;
    areaBlobSV.value = calibration.sizeSlider;
    surcoCmSV.value = distEntreSurcosCM;
  }, [calibration, distEntreSurcosCM, distNormSV, areaBlobSV, surcoCmSV]);

  useEffect(() => {
    lowHCalSV.value = debugSettings.lowHCalibrate;
    lowHCountSV.value = debugSettings.lowHCount;
    highHSV.value = debugSettings.highH;
    lowSSV.value = debugSettings.lowS;
    lowVSV.value = debugSettings.lowV;
    showMaskSV.value = debugSettings.showMask;
    rotOverrideSV.value = debugSettings.rotationOverride;
  }, [
    debugSettings,
    lowHCalSV,
    lowHCountSV,
    highHSV,
    lowSSV,
    lowVSV,
    showMaskSV,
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
      };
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

      const rotation = getUprightRotation(frame.orientation, rotOverrideSV.value, IS_IOS);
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
          countTotal: fresh.countTotal,
          totalM: fresh.totalM,
          cantidadTotalXHect: fresh.cantidadTotalXHect,
          densidadM2: fresh.densidadM2,
          densidadAcre: fresh.densidadAcre,
          _token: token,
        };
      }

      const result = processRgbFrameWithOpenCV(
        rgb,
        {
          width: PROC_WIDTH,
          height: PROC_HEIGHT,
          mode: modeSV.value,
          distBarrasNormalized: distNormSV.value,
          areaBlob: areaBlobSV.value,
          distEntreSurcosCM: surcoCmSV.value,
          lowHCalibrate: lowHCalSV.value,
          lowHCount: lowHCountSV.value,
          highH: highHSV.value,
          lowS: lowSSV.value,
          lowV: lowVSV.value,
          showMask: showMaskSV.value,
        },
        global.__pcTracker,
        fps,
      );
      result.debugFrameInfo = `${frame.width}x${frame.height} ${frame.orientation} -> ${rotation}`;

      // Throttle JS overlay updates to ~18fps while OpenCV tracks every single frame
      if (now - lastUiPushTsSV.value >= 55) {
        lastUiPushTsSV.value = now;
        pushOverlayToJS(result);
      }
    },
    [
      resize,
      modeSV,
      distNormSV,
      areaBlobSV,
      surcoCmSV,
      lowHCalSV,
      lowHCountSV,
      highHSV,
      lowSSV,
      lowVSV,
      showMaskSV,
      rotOverrideSV,
      resetTokenSV,
      lastFrameTsSV,
      lastUiPushTsSV,
      pushOverlayToJS,
    ],
  );

  const handleToggleCameraPress = useCallback(async () => {
    if (!isCameraPlaying && !hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        return;
      }
    }
    onToggleCamera();
  }, [isCameraPlaying, hasPermission, requestPermission, onToggleCamera]);

  const handleToggleCountPress = useCallback(() => {
    onToggleCount(latestMetricsRef.current);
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
            <Text style={styles.permissionText}>{strings.process.cameraPermissionBody}</Text>
            <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
              <Text style={styles.permissionBtnText}>{strings.process.grantPermission}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openSettings()}>
              <Text style={styles.settingsLink}>Settings</Text>
            </TouchableOpacity>
          </View>
        ) : isCameraPlaying && !device ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionText}>{strings.process.noCameraDevice}</Text>
          </View>
        ) : null}

        {/* Exact legacy magenta GPS label at top-left */}
        <Text style={styles.gpsText} pointerEvents="none">
          {strings.process.gpsLabel(gps.lat, gps.lon)}
        </Text>

        {/* Discreet field-testing Debug pill at top-right */}
        <TouchableOpacity
          style={styles.debugPill}
          onPress={() => setDebugOpen((v) => !v)}
          activeOpacity={0.7}
        >
          <Text style={styles.debugPillText}>
            {debugOpen ? '✕ DBG' : `DBG${isCameraPlaying ? ` ${overlay.fps}fps` : ''}`}
          </Text>
        </TouchableOpacity>

        {debugOpen && (
          <View style={styles.debugPanel}>
            <Text style={styles.debugRowText}>
              {`N=${overlay.metrics.countTotal} | M=${overlay.metrics.totalM.toFixed(2)}m | Pl/ha=${Math.round(overlay.metrics.cantidadTotalXHect)}`}
            </Text>
            <Text style={styles.debugRowText}>
              {`anchoMin=${overlay.anchoMin}px | surco=${overlay.distEntreSurcosPX}px (${distEntreSurcosCM}cm)`}
            </Text>
            {overlay.debugFrameInfo ? (
              <Text style={styles.debugRowText}>{`Frame: ${overlay.debugFrameInfo}`}</Text>
            ) : null}

            <View style={styles.debugInlineRow}>
              <Text style={styles.debugLabel}>{`H_min Verde: ${debugSettings.lowHCount}`}</Text>
              <Slider
                style={styles.debugSlider}
                minimumValue={15}
                maximumValue={50}
                step={1}
                value={debugSettings.lowHCount}
                minimumTrackTintColor={COLORS.primary}
                maximumTrackTintColor="#FFFFFF"
                thumbTintColor={COLORS.primary}
                onValueChange={(v) => {
                  const val = Math.round(v);
                  onChangeDebugSettings({
                    ...debugSettings,
                    lowHCalibrate: val,
                    lowHCount: val,
                  });
                }}
              />
            </View>

            <View style={styles.debugButtonsRow}>
              <TouchableOpacity
                style={[styles.debugChip, debugSettings.showMask && styles.debugChipActive]}
                onPress={() =>
                  onChangeDebugSettings({
                    ...debugSettings,
                    showMask: !debugSettings.showMask,
                  })
                }
              >
                <Text style={styles.debugChipText}>
                  {debugSettings.showMask ? 'Mask: ON' : 'Mask: OFF'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.debugChip}
                onPress={() => {
                  const idx = ROTATION_OPTIONS.indexOf(debugSettings.rotationOverride);
                  const next = ROTATION_OPTIONS[(idx + 1) % ROTATION_OPTIONS.length];
                  onChangeDebugSettings({ ...debugSettings, rotationOverride: next });
                }}
              >
                <Text style={styles.debugChipText}>{`Rot: ${debugSettings.rotationOverride}`}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Bottom 25%: Exact legacy #CCCCCC controls panel */}
      <View style={styles.controlsArea}>
        <View style={styles.sliderRow}>
          <Text style={styles.sliderLabel}>{strings.process.setDistance}</Text>
          <Slider
            style={styles.slider}
            minimumValue={1}
            maximumValue={100}
            step={1}
            value={calibration.distanceSlider}
            disabled={isCounting}
            minimumTrackTintColor={COLORS.primary}
            maximumTrackTintColor="#9E9E9E"
            thumbTintColor={isCounting ? '#9E9E9E' : COLORS.primary}
            onValueChange={(value) =>
              onChangeCalibration({
                ...calibration,
                distanceSlider: Math.round(value),
              })
            }
          />
        </View>

        <View style={styles.sliderRow}>
          <Text style={styles.sliderLabel}>{strings.process.setSize}</Text>
          <Slider
            style={styles.slider}
            minimumValue={0.25}
            maximumValue={3.0}
            step={0.05}
            value={calibration.sizeSlider}
            disabled={isCounting}
            minimumTrackTintColor={COLORS.primary}
            maximumTrackTintColor="#9E9E9E"
            thumbTintColor={isCounting ? '#9E9E9E' : COLORS.primary}
            onValueChange={(value) =>
              onChangeCalibration({
                ...calibration,
                sizeSlider: Number(value.toFixed(2)),
              })
            }
          />
        </View>

        <View style={styles.buttonsRow}>
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={handleToggleCameraPress}
            activeOpacity={0.8}
          >
            <Text style={styles.controlBtnText} numberOfLines={2}>
              {isCameraPlaying ? strings.process.stopCamera : strings.process.startCamera}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.controlBtn, !isCameraPlaying && styles.controlBtnDisabled]}
            disabled={!isCameraPlaying}
            onPress={handleToggleCountPress}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.controlBtnText, !isCameraPlaying && styles.controlBtnTextDisabled]}
              numberOfLines={2}
            >
              {isCounting ? strings.process.finishCounting : strings.process.count}
            </Text>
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
    flex: 3,
    backgroundColor: COLORS.cameraIdleBg,
    overflow: 'hidden',
    position: 'relative',
  },
  maskOverlay: {
    opacity: 0.48,
  },
  gpsText: {
    position: 'absolute',
    top: 8,
    left: 10,
    color: COLORS.gpsText,
    fontSize: 13,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  debugPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  debugPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  debugPanel: {
    position: 'absolute',
    top: 38,
    right: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 6,
    padding: 10,
    gap: 6,
  },
  debugRowText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  debugInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  debugLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    width: 110,
  },
  debugSlider: {
    flex: 1,
    height: 30,
  },
  debugButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  debugChip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  debugChipActive: {
    backgroundColor: COLORS.primary,
  },
  debugChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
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
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  permissionBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 4,
  },
  permissionBtnText: {
    color: COLORS.onPrimary,
    fontWeight: '700',
  },
  settingsLink: {
    color: '#FFFFFF',
    textDecorationLine: 'underline',
    fontSize: 13,
  },
  controlsArea: {
    flex: 1,
    backgroundColor: COLORS.controlsPanelBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    justifyContent: 'space-evenly',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sliderLabel: {
    width: '38%',
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  slider: {
    flex: 1,
    height: 34,
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  controlBtn: {
    flex: 1,
    height: 46,
    backgroundColor: COLORS.primary,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    elevation: 3,
  },
  controlBtnDisabled: {
    backgroundColor: COLORS.disabledBg,
    elevation: 0,
  },
  controlBtnText: {
    color: COLORS.onPrimary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  controlBtnTextDisabled: {
    color: COLORS.disabledText,
  },
});
