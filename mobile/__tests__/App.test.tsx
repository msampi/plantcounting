import React from 'react';
import { TextInput } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';
import { DEMO_ACCOUNT } from '../src/services/auth';
import { saveCountRecord } from '../src/services/counts';
import { resetLastKnownLocation } from '../src/services/gps';
import { saveProfile } from '../src/services/storage';
import { DEFAULT_PROFILE } from '../src/types/app';
import {
  getAsyncStorageMemory,
  getFsEntries,
  getGeoState,
  getOpenFileMock,
  getShareMock,
  readMockFile,
  todayStamp,
} from './helpers';

async function renderApp() {
  const view = render(<App />);
  await waitFor(() => expect(screen.getByText('Iniciar sesión')).toBeTruthy());
  return view;
}

async function loginDemo() {
  await renderApp();
  const inputs = screen.UNSAFE_getAllByType(TextInput);
  fireEvent.changeText(inputs[0], DEMO_ACCOUNT.email);
  fireEvent.changeText(inputs[1], DEMO_ACCOUNT.password);
  fireEvent.press(screen.getByText('Ingresar'));
  await waitFor(() => expect(screen.getByText('Conteos anteriores')).toBeTruthy());
}

async function fillPlotAndContinue() {
  fireEvent.press(screen.getByLabelText('Nuevo Conteo'));
  await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());

  const inputs = screen.UNSAFE_getAllByType(TextInput);
  fireEvent.changeText(inputs[0], 'la esperanza');
  fireEvent.changeText(inputs[1], '12');
  fireEvent.changeText(inputs[2], '70');
  fireEvent.press(screen.getByText('Cultivo'));
  fireEvent.press(screen.getByText('Maíz'));
  fireEvent.press(screen.getByText('Unidades'));
  fireEvent.press(screen.getByText('Hectáreas'));
  fireEvent.press(screen.getByText('Continuar'));
  await waitFor(() => expect(screen.getByText('Cámara detenida')).toBeTruthy());
}

async function completeCount() {
  fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
  await waitFor(() => expect(screen.getByText('Detener la Cámara')).toBeTruthy());

  fireEvent.press(screen.getByText('Contar'));
  await waitFor(() => expect(screen.getByText('Finalizar Conteo')).toBeTruthy());

  fireEvent.press(screen.getByText('Finalizar Conteo'));
  await waitFor(() => expect(screen.getByText('Generar el informe')).toBeTruthy());
  expect(
    screen.getByText(/Experimental: no hay plantas suficientes para calcular el espaciamiento/),
  ).toBeTruthy();
}

describe('App flows', () => {
  test('opens on login and rejects a wrong password', async () => {
    await renderApp();
    const inputs = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(inputs[0], DEMO_ACCOUNT.email);
    fireEvent.changeText(inputs[1], 'wrong');
    fireEvent.press(screen.getByText('Ingresar'));

    await waitFor(() => expect(screen.getByText('E-mail o contraseña incorrectos.')).toBeTruthy());
  });

  test('logs in with the demo user and shows the empty home', async () => {
    await loginDemo();
    expect(screen.getByText('Conteos anteriores')).toBeTruthy();
    expect(screen.getByText('Todavía no hay conteos')).toBeTruthy();
  });

  test('registers a local account and lands on home', async () => {
    await renderApp();
    fireEvent.press(screen.getByText('¿No tenés cuenta? Registrate'));
    await waitFor(() => expect(screen.getByText('Crear cuenta')).toBeTruthy());

    const inputs = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(inputs[0], 'Juan');
    fireEvent.changeText(inputs[1], 'Gomez');
    fireEvent.changeText(inputs[2], '123456');
    fireEvent.changeText(inputs[3], 'juan@mail.com');
    fireEvent.changeText(inputs[5], 'secret1');
    fireEvent.press(screen.getByText('Registrarme'));

    await waitFor(() => expect(screen.getByText('Conteos anteriores')).toBeTruthy());
  });

  test('returns from new count plot screen with the top bar back button', async () => {
    await loginDemo();
    fireEvent.press(screen.getByText('Nuevo Conteo'));
    await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Volver'));
    await waitFor(() => expect(screen.getByText('Conteos anteriores')).toBeTruthy());
  });

  test('restores last furrow spacing after login and keeps it on a new count', async () => {
    await saveProfile({ ...DEFAULT_PROFILE, distEntreSurcosCM: '70' });
    await loginDemo();
    fireEvent.press(screen.getByLabelText('Nuevo Conteo'));
    await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());

    const inputs = screen.UNSAFE_getAllByType(TextInput);
    expect(inputs[2].props.value).toBe('70');
  });

  test('starts a new count without account fields and continues to process', async () => {
    await loginDemo();
    fireEvent.press(screen.getByText('Nuevo Conteo'));
    await waitFor(() => expect(screen.getByText('Continuar')).toBeTruthy());

    expect(screen.queryByText('Empresa')).toBeNull();
    expect(screen.queryByText('Nombre y apellido')).toBeNull();
    expect(screen.getByText('Nombre del campo')).toBeTruthy();

    const inputs = screen.UNSAFE_getAllByType(TextInput);
    fireEvent.changeText(inputs[0], 'la esperanza');
    fireEvent.changeText(inputs[1], '12');
    fireEvent.press(screen.getByText('Cultivo'));
    fireEvent.press(screen.getByText('Maíz'));
    fireEvent.press(screen.getByText('Unidades'));
    fireEvent.press(screen.getByText('Hectáreas'));
    fireEvent.press(screen.getByText('Continuar'));
    await waitFor(() => expect(screen.getByText('Cámara detenida')).toBeTruthy());
    expect(screen.getByText('Ajustar Distancia')).toBeTruthy();
  });

  test('opens help from the top bar, switches language, and returns home from the title', async () => {
    await loginDemo();
    fireEvent.press(screen.getByLabelText('Ayuda'));
    await waitFor(() =>
      expect(
        screen.getByText(
          'Esta aplicación tiene como objetivo brindar una solución tecnológica para la tarea de conteo de plantas en surcos de una parcela particular.',
        ),
      ).toBeTruthy(),
    );

    fireEvent.press(screen.getByLabelText('Idioma'));
    fireEvent.press(screen.getByLabelText('Plant Counting G&D'));
    await waitFor(() => expect(screen.getByText('Previous counts')).toBeTruthy());
  });

  test('persists calibration slider changes', async () => {
    await loginDemo();
    await fillPlotAndContinue();
    const sliders = screen.getAllByRole('adjustable');
    fireEvent(sliders[0], 'valueChange', 64);

    await waitFor(() => {
      const raw = getAsyncStorageMemory().get('@plantcensus/calibration_v1');
      expect(raw).toBeTruthy();
      expect(JSON.parse(raw as string).distanceSlider).toBe(64);
    });
  });

  test('shows a GPS warning and still starts counting when location is unavailable', async () => {
    resetLastKnownLocation();
    getGeoState().mode = 'error';
    await loginDemo();
    await fillPlotAndContinue();

    fireEvent.press(screen.getByText('Iniciar Cámara\ny Calibrar'));
    await waitFor(() => expect(screen.getByText('Detener la Cámara')).toBeTruthy());
    fireEvent.press(screen.getByText('Contar'));

    await waitFor(() => expect(screen.getByText('Advertencia!')).toBeTruthy());
    fireEvent.press(screen.getByText('OK'));
    await waitFor(() => expect(screen.getByText('Finalizar Conteo')).toBeTruthy());
  });

  test('saves the finished count on home and generates a report with account data', async () => {
    await loginDemo();
    await fillPlotAndContinue();
    await completeCount();

    fireEvent.press(screen.getByText('Generar'));
    await waitFor(() => expect(screen.getByText('Informe generado')).toBeTruthy());
    expect(screen.getByText('Conteos anteriores')).toBeTruthy();
    expect(screen.getByText('LA ESPERANZA')).toBeTruthy();

    const stamp = todayStamp();
    const txt = readMockFile(`/mock/docs/ConteoGyD/Reportes/${stamp}-Reportes.txt`);
    expect(txt).toContain('Nombre de la Empresa: GYD');
    expect(txt).toContain('Nombre del Usuario: ANA PEREZ');
    expect(txt).toContain('Nombre del campo: LA ESPERANZA');
    expect(txt).toContain('Distancia entre surcos: 70 centímetros');

    const dataPath = [...getFsEntries().keys()].find((p) => p.endsWith('-Datos.csv'));
    expect(dataPath).toBeTruthy();
    expect(readMockFile(dataPath as string)).toContain('campo;LA ESPERANZA');
    fireEvent.press(screen.getByText('Datos'));
    expect(getShareMock()).toHaveBeenLastCalledWith(
      expect.objectContaining({ urls: [`file://${dataPath}`] }),
    );

    fireEvent.press(screen.getByText('OK'));
    await waitFor(() => expect(screen.getByText('LA ESPERANZA')).toBeTruthy());
    expect(screen.getByText('Lote 12 · Maíz')).toBeTruthy();

    fireEvent.press(screen.getByText('LA ESPERANZA'));
    await waitFor(() =>
      expect(getOpenFileMock()).toHaveBeenLastCalledWith(dataPath, { mime: 'text/csv' }),
    );
  });

  test('explains when a past count has no data file', async () => {
    await saveCountRecord({
      id: '1',
      campo: 'EL OMBU',
      lote: '3',
      cultivo: 'soy',
      fecha: '2026-12-20T10:00:00.000Z',
    });
    await loginDemo();
    fireEvent.press(screen.getByText('EL OMBU'));
    await waitFor(() => expect(screen.getByText('Sin archivo de datos')).toBeTruthy());
  });
});
