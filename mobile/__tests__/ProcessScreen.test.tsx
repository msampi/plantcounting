import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ProcessScreen } from '../src/screens/ProcessScreen';
import { STRINGS } from '../src/i18n/strings';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_DEBUG_SETTINGS,
  type CalibrationValues,
} from '../src/types/app';
import { getCameraPermissionMock, setCameraDeviceAvailable } from './helpers';

function renderProcess(overrides?: {
  isCameraPlaying?: boolean;
  isCounting?: boolean;
  calibration?: CalibrationValues;
  distEntreSurcosCM?: number;
}) {
  const onChangeCalibration = jest.fn();
  const onChangeDebugSettings = jest.fn();
  const onToggleCamera = jest.fn();
  const onToggleCount = jest.fn();
  const onMetricsUpdate = jest.fn();

  const view = render(
    <ProcessScreen
      strings={STRINGS.es}
      calibration={overrides?.calibration ?? DEFAULT_CALIBRATION}
      distEntreSurcosCM={overrides?.distEntreSurcosCM ?? 53}
      isCameraPlaying={overrides?.isCameraPlaying ?? false}
      isCounting={overrides?.isCounting ?? false}
      gps={{ lat: 0, lon: 0, available: false }}
      debugSettings={DEFAULT_DEBUG_SETTINGS}
      onChangeCalibration={onChangeCalibration}
      onChangeDebugSettings={onChangeDebugSettings}
      onToggleCamera={onToggleCamera}
      onToggleCount={onToggleCount}
      onMetricsUpdate={onMetricsUpdate}
    />,
  );

  return {
    ...view,
    onChangeCalibration,
    onChangeDebugSettings,
    onToggleCamera,
    onToggleCount,
  };
}

describe('ProcessScreen', () => {
  test('shows the idle camera scene and disables Count until the camera starts', () => {
    const { onToggleCount } = renderProcess();

    expect(screen.getByText('Cámara detenida')).toBeTruthy();
    expect(screen.getByText('Ajustar Distancia')).toBeTruthy();
    expect(screen.getByText('Área de Lectura')).toBeTruthy();
    expect(screen.getByText('Tamaño de Planta')).toBeTruthy();

    fireEvent.press(screen.getByText('Contar'));
    expect(onToggleCount).not.toHaveBeenCalled();
  });

  test('starts the camera after permission is already granted', async () => {
    const { onToggleCamera } = renderProcess();

    fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
    await waitFor(() => expect(onToggleCamera).toHaveBeenCalledTimes(1));
  });

  test('requests camera permission before starting when it is missing', async () => {
    const permission = getCameraPermissionMock();
    permission.hasPermission = false;
    const { onToggleCamera } = renderProcess();

    fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
    await waitFor(() => expect(permission.requestPermission).toHaveBeenCalled());
    expect(onToggleCamera).toHaveBeenCalledTimes(1);
  });

  test('still starts the camera session when permission is denied so the grant UI can appear', async () => {
    const permission = getCameraPermissionMock();
    permission.hasPermission = false;
    permission.requestPermission.mockResolvedValue(false);
    const { onToggleCamera } = renderProcess();

    fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
    await waitFor(() => expect(onToggleCamera).toHaveBeenCalledTimes(1));
  });

  test('shows the grant and settings actions when the camera is playing without permission', async () => {
    const permission = getCameraPermissionMock();
    permission.hasPermission = false;
    renderProcess({ isCameraPlaying: true });

    expect(screen.getByText('Permiso de cámara requerido')).toBeTruthy();
    expect(screen.getByText('Conceder permiso')).toBeTruthy();
    expect(screen.getByText('Abrir Ajustes')).toBeTruthy();
  });

  test('opens Settings when granting camera permission is denied again', async () => {
    const permission = getCameraPermissionMock();
    permission.hasPermission = false;
    permission.requestPermission.mockResolvedValue(false);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();

    renderProcess({ isCameraPlaying: true });
    fireEvent.press(screen.getByText('Conceder permiso'));

    await waitFor(() => expect(openSettings).toHaveBeenCalled());
    openSettings.mockRestore();
  });

  test('shows a missing-device message when the camera is playing without a back camera', () => {
    setCameraDeviceAvailable(false);
    renderProcess({ isCameraPlaying: true });

    expect(screen.getByText('No se detectó cámara trasera en este dispositivo.')).toBeTruthy();
  });

  test('locks calibration sliders while counting and still allows finishing the count', () => {
    const { onChangeCalibration, onToggleCount } = renderProcess({
      isCameraPlaying: true,
      isCounting: true,
    });

    const sliders = screen.getAllByRole('adjustable');
    expect(sliders[0].props.accessibilityState.disabled).toBe(true);
    fireEvent(sliders[0], 'valueChange', 80);
    expect(onChangeCalibration).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText('Finalizar Conteo'));
    expect(onToggleCount).toHaveBeenCalledTimes(1);
  });

  test('updates distance, reading area and plant size from the sliders', () => {
    const { onChangeCalibration } = renderProcess();
    const sliders = screen.getAllByRole('adjustable');

    fireEvent(sliders[0], 'valueChange', 72);
    expect(onChangeCalibration).toHaveBeenLastCalledWith({
      ...DEFAULT_CALIBRATION,
      distanceSlider: 72,
    });

    fireEvent(sliders[1], 'valueChange', 80);
    expect(onChangeCalibration).toHaveBeenLastCalledWith({
      ...DEFAULT_CALIBRATION,
      readingAreaSlider: 80,
    });

    fireEvent(sliders[2], 'valueChange', 1.25);
    expect(onChangeCalibration).toHaveBeenLastCalledWith({
      ...DEFAULT_CALIBRATION,
      sizeSlider: 1.25,
    });
  });

  test('opens the debug panel and toggles mask, merged plants and rotation', () => {
    const { onChangeDebugSettings } = renderProcess({ distEntreSurcosCM: 70 });

    fireEvent.press(screen.getByText('DBG'));
    expect(screen.getByText(/70cm/)).toBeTruthy();
    expect(screen.getByText('Mask: OFF')).toBeTruthy();

    fireEvent.press(screen.getByText('Mask: OFF'));
    expect(onChangeDebugSettings).toHaveBeenLastCalledWith({
      ...DEFAULT_DEBUG_SETTINGS,
      showMask: true,
    });

    fireEvent.press(screen.getByText('Pegadas: OFF'));
    expect(onChangeDebugSettings).toHaveBeenLastCalledWith({
      ...DEFAULT_DEBUG_SETTINGS,
      splitMergedPlants: true,
    });

    fireEvent.press(screen.getByText('Rot: auto'));
    expect(onChangeDebugSettings).toHaveBeenLastCalledWith({
      ...DEFAULT_DEBUG_SETTINGS,
      rotationOverride: '0deg',
    });
  });
});
