import React from 'react';
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { UserScreen } from '../src/screens/UserScreen';
import { STRINGS } from '../src/i18n/strings';
import { DEFAULT_PROFILE, type UserProfile } from '../src/types/app';

function renderUser(overrides?: {
  profile?: UserProfile;
  isValidated?: boolean;
  canGenerateReport?: boolean;
}) {
  const onChangeProfile = jest.fn();
  const onValidate = jest.fn();
  const onGenerateReport = jest.fn();
  const view = render(
    <UserScreen
      strings={STRINGS.es}
      profile={overrides?.profile ?? DEFAULT_PROFILE}
      isValidated={overrides?.isValidated ?? false}
      canGenerateReport={overrides?.canGenerateReport ?? false}
      onChangeProfile={onChangeProfile}
      onValidate={onValidate}
      onGenerateReport={onGenerateReport}
    />,
  );
  return { ...view, onChangeProfile, onValidate, onGenerateReport };
}

function fillRequiredProfile(): UserProfile {
  return {
    ...DEFAULT_PROFILE,
    empresa: 'GYD',
    nombre: 'ANA PEREZ',
    campo: 'LA ESPERANZA',
    lote: '12',
    cultivo: 'corn',
    unidades: 'hectares',
    distEntreSurcosCM: '53',
  };
}

describe('UserScreen', () => {
  test('blocks validation and shows helpers when required fields are empty', () => {
    const { onValidate } = renderUser();

    fireEvent.press(screen.getByText('Validar datos'));

    expect(onValidate).not.toHaveBeenCalled();
    expect(screen.getByText('Por favor, ingrese el nombre de su empresa')).toBeTruthy();
    expect(screen.getByText('Por favor, ingrese su nombre completo')).toBeTruthy();
    expect(screen.getByText('Por favor, ingrese el nombre del campo')).toBeTruthy();
    expect(screen.getByText('Por favor, ingrese el nombre o número de lote')).toBeTruthy();
  });

  test('uppercases operator fields and keeps furrow spacing numeric', () => {
    const { onChangeProfile } = renderUser();
    const inputs = screen.UNSAFE_getAllByType(TextInput);

    fireEvent.changeText(inputs[0], 'gyd');
    expect(onChangeProfile).toHaveBeenLastCalledWith({ ...DEFAULT_PROFILE, empresa: 'GYD' });

    fireEvent.changeText(inputs[4], '7a0cm');
    expect(onChangeProfile).toHaveBeenLastCalledWith({
      ...DEFAULT_PROFILE,
      distEntreSurcosCM: '70',
    });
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

  test('validates a complete profile and keeps Informe disabled until a count exists', () => {
    const profile = fillRequiredProfile();
    const { onValidate, onGenerateReport } = renderUser({ profile });

    fireEvent.press(screen.getByText('Validar datos'));
    expect(onValidate).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByText('Informe'));
    expect(onGenerateReport).not.toHaveBeenCalled();
  });

  test('enables Informe after validation and a completed count', () => {
    const { onGenerateReport } = renderUser({
      profile: fillRequiredProfile(),
      isValidated: true,
      canGenerateReport: true,
    });

    expect(screen.getByText('Validado')).toBeTruthy();
    fireEvent.press(screen.getByText('Informe'));
    expect(onGenerateReport).toHaveBeenCalledTimes(1);
  });

  test('rejects a zero furrow spacing', () => {
    const { onValidate } = renderUser({
      profile: { ...fillRequiredProfile(), distEntreSurcosCM: '0' },
    });

    fireEvent.press(screen.getByText('Validar datos'));
    expect(onValidate).not.toHaveBeenCalled();
    expect(screen.getByText('Por favor, ingrese la distancia entre surcos [cm]')).toBeTruthy();
  });
});
