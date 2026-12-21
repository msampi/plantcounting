import React from 'react';
import { TextInput } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';
import { resetLastKnownLocation } from '../src/services/gps';
import { getAsyncStorageMemory, getGeoState, readMockFile, todayStamp } from './helpers';

async function renderApp() {
  const view = render(<App />);
  await waitFor(() => expect(screen.getByText('Cámara detenida')).toBeTruthy());
  return view;
}

async function openDrawer() {
  fireEvent.press(screen.getByLabelText('Menu'));
  await waitFor(() => expect(screen.getByText('Usuario')).toBeTruthy());
}

async function fillAndValidateProfile() {
  await openDrawer();
  fireEvent.press(screen.getByText('Usuario'));
  await waitFor(() => expect(screen.getByText('Validar datos')).toBeTruthy());

  const inputs = screen.UNSAFE_getAllByType(TextInput);
  fireEvent.changeText(inputs[0], 'gyd');
  fireEvent.changeText(inputs[1], 'ana perez');
  fireEvent.changeText(inputs[2], 'la esperanza');
  fireEvent.changeText(inputs[3], '12');
  fireEvent.press(screen.getByText('Cultivo'));
  fireEvent.press(screen.getByText('Maíz'));
  fireEvent.press(screen.getByText('Unidades'));
  fireEvent.press(screen.getByText('Hectáreas'));
  fireEvent.press(screen.getByText('Validar datos'));
  await waitFor(() => expect(screen.getByText('Validado')).toBeTruthy());
}

async function completeCount() {
  await openDrawer();
  fireEvent.press(screen.getByText('Procesar'));
  await waitFor(() => expect(screen.getByText('Iniciar Cámara\ny Calibrar')).toBeTruthy());

  fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
  await waitFor(() => expect(screen.getByText('Detener la Cámara')).toBeTruthy());

  fireEvent.press(screen.getByText('Contar'));
  await waitFor(() => expect(screen.getByText('Finalizar Conteo')).toBeTruthy());

  fireEvent.press(screen.getByText('Finalizar Conteo'));
  await waitFor(() => expect(screen.getByText('Generar el informe')).toBeTruthy());
}

describe('App flows', () => {
  test('opens on Procesar and navigates through the drawer', async () => {
    await renderApp();
    expect(screen.getByText('Plant Counting G&D')).toBeTruthy();

    await openDrawer();
    fireEvent.press(screen.getByText('Info'));
    await waitFor(() =>
      expect(
        screen.getByText(
          'Esta aplicación tiene como objetivo brindar una solución tecnológica para la tarea de conteo de plantas en surcos de una parcela particular.',
        ),
      ).toBeTruthy(),
    );

    await openDrawer();
    fireEvent.press(screen.getByText('Usuario'));
    await waitFor(() => expect(screen.getByText('Validar datos')).toBeTruthy());
  });

  test('toggles language between Spanish and English', async () => {
    await renderApp();
    await openDrawer();
    fireEvent.press(screen.getByText('Idioma'));

    await waitFor(() => expect(screen.getByText('Camera stopped')).toBeTruthy());
    expect(screen.getByText('Start Camera\nand Setup')).toBeTruthy();
  });

  test('persists calibration slider changes', async () => {
    await renderApp();
    const sliders = screen.getAllByRole('adjustable');
    fireEvent(sliders[0], 'valueChange', 64);

    await waitFor(() => {
      const raw = getAsyncStorageMemory().get('@plantcensus/calibration_v1');
      expect(raw).toBeTruthy();
      expect(JSON.parse(raw as string).distanceSlider).toBe(64);
    });
  });

  test('asks for a profile before generating a report after counting', async () => {
    await renderApp();
    await completeCount();

    fireEvent.press(screen.getByText('Generar'));
    await waitFor(() => expect(screen.getByText('Validar datos')).toBeTruthy());
  });

  test('shows a GPS warning and still starts counting when location is unavailable', async () => {
    resetLastKnownLocation();
    getGeoState().mode = 'error';
    await renderApp();

    fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
    await waitFor(() => expect(screen.getByText('Detener la Cámara')).toBeTruthy());
    fireEvent.press(screen.getByText('Contar'));

    await waitFor(() => expect(screen.getByText('Advertencia!')).toBeTruthy());
    fireEvent.press(screen.getByText('OK'));
    await waitFor(() => expect(screen.getByText('Finalizar Conteo')).toBeTruthy());
  });

  test('generates TXT/KML reports after a validated count', async () => {
    await renderApp();
    await fillAndValidateProfile();
    await completeCount();

    fireEvent.press(screen.getByText('Generar'));
    await waitFor(() => expect(screen.getByText('Informe generado')).toBeTruthy());

    const stamp = todayStamp();
    const txt = readMockFile(`/mock/docs/ConteoGyD/Reportes/${stamp}-Reportes.txt`);
    expect(txt).toContain('Nombre de la Empresa: GYD');
    expect(txt).toContain('Nombre del Usuario: ANA PEREZ');
    expect(getAsyncStorageMemory().get('@plantcensus/profile_v1')).toContain('GYD');
  });
});
