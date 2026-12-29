import React from 'react';
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { UserScreen } from '../src/screens/UserScreen';
import { STRINGS } from '../src/i18n/strings';
import { DEFAULT_PROFILE, type UserProfile } from '../src/types/app';
import { parseFurrowSpacing, sanitizeFurrowSpacing } from '../src/utils/furrowSpacing';

function renderUser(profile: UserProfile = DEFAULT_PROFILE) {
  const onChangeProfile = jest.fn();
  const onContinue = jest.fn();
  const view = render(
    <UserScreen
      strings={STRINGS.es}
      profile={profile}
      onChangeProfile={onChangeProfile}
      onContinue={onContinue}
    />,
  );
  return { ...view, onChangeProfile, onContinue };
}

function fillPlotProfile(): UserProfile {
  return {
    ...DEFAULT_PROFILE,
    campo: 'LA ESPERANZA',
    lote: '12',
    cultivo: 'corn',
    unidades: 'hectares',
    distEntreSurcosCM: '53',
  };
}

describe('UserScreen', () => {
  test('does not show account fields that already come from registration', () => {
    renderUser();

    expect(screen.queryByText('Empresa')).toBeNull();
    expect(screen.queryByText('Nombre y apellido')).toBeNull();
    expect(screen.queryByText('Teléfono')).toBeNull();
    expect(screen.queryByText('E-mail')).toBeNull();
    expect(screen.getByText('Nombre del campo')).toBeTruthy();
    expect(screen.getByText('Continuar')).toBeTruthy();
  });

  test('blocks continue and shows helpers when plot fields are empty', () => {
    const { onContinue } = renderUser();

    fireEvent.press(screen.getByText('Continuar'));

    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByText('Por favor, ingrese el nombre del campo')).toBeTruthy();
    expect(screen.getByText('Por favor, ingrese el nombre o número de lote')).toBeTruthy();
  });

  test('uppercases plot fields and keeps furrow spacing numeric', () => {
    const { onChangeProfile } = renderUser();
    const inputs = screen.UNSAFE_getAllByType(TextInput);

    fireEvent.changeText(inputs[0], 'la esperanza');
    expect(onChangeProfile).toHaveBeenLastCalledWith({
      ...DEFAULT_PROFILE,
      campo: 'LA ESPERANZA',
    });

    fireEvent.changeText(inputs[2], '7a0cm');
    expect(onChangeProfile).toHaveBeenLastCalledWith({
      ...DEFAULT_PROFILE,
      distEntreSurcosCM: '70',
    });
  });

  test('keeps decimals in the furrow spacing instead of turning 52,5 into 525', () => {
    const { onChangeProfile } = renderUser();
    const inputs = screen.UNSAFE_getAllByType(TextInput);

    fireEvent.changeText(inputs[2], '52,5');
    expect(onChangeProfile).toHaveBeenLastCalledWith({
      ...DEFAULT_PROFILE,
      distEntreSurcosCM: '52,5',
    });
    expect(parseFurrowSpacing('52,5')).toBe(52.5);
    expect(parseFurrowSpacing('52.5')).toBe(52.5);
    expect(parseFurrowSpacing('')).toBeNull();
    expect(sanitizeFurrowSpacing('52,5,1')).toBe('52,51');
  });

  test('selects crop and units from the dropdowns', () => {
    const { onChangeProfile } = renderUser();

    fireEvent.press(screen.getByText('Cultivo'));
    fireEvent.press(screen.getByText('Maíz'));
    expect(onChangeProfile).toHaveBeenLastCalledWith({ ...DEFAULT_PROFILE, cultivo: 'corn' });

    fireEvent.press(screen.getByText('Unidades'));
    fireEvent.press(screen.getByText('Hectáreas'));
    expect(onChangeProfile).toHaveBeenLastCalledWith({
      ...DEFAULT_PROFILE,
      unidades: 'hectares',
    });
  });

  test('continues when the plot form is complete', () => {
    const { onContinue } = renderUser(fillPlotProfile());

    fireEvent.press(screen.getByText('Continuar'));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test('rejects a zero furrow spacing', () => {
    const { onContinue } = renderUser({ ...fillPlotProfile(), distEntreSurcosCM: '0' });

    fireEvent.press(screen.getByText('Continuar'));
    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByText('Por favor, ingrese la distancia entre surcos [cm]')).toBeTruthy();
  });
});
