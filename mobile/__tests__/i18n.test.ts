import { STRINGS } from '../src/i18n/strings';

function collectKeys(value: unknown, prefix = ''): string[] {
  if (typeof value === 'function' || value === null || typeof value !== 'object') {
    return prefix ? [prefix] : [];
  }
  return Object.keys(value as Record<string, unknown>).flatMap((key) =>
    collectKeys((value as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n', () => {
  test('Spanish and English expose the same string keys', () => {
    expect(collectKeys(STRINGS.es).sort()).toEqual(collectKeys(STRINGS.en).sort());
  });

  test('formats density and GPS labels in both languages', () => {
    expect(STRINGS.es.process.gpsLabel(-34.6, -58.38)).toBe('-34.600000\n-58.380000');
    expect(STRINGS.en.dialogs.unitPerHa(1234.6)).toContain('plants per hectare');
    expect(STRINGS.es.dialogs.unitPerM2(2.2)).toContain('plantas por metros²');
  });
});
