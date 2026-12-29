import { generateLegacyReports, shareGeneratedReports } from '../src/services/reports';
import { DEFAULT_PROFILE, EMPTY_METRICS } from '../src/types/app';
import { getShareMock, readMockFile, todayStamp } from './helpers';

const profile = {
  ...DEFAULT_PROFILE,
  empresa: 'GYD',
  nombre: 'ANA PEREZ',
  campo: 'LA ESPERANZA',
  lote: '12',
  cultivo: 'corn' as const,
  unidades: 'hectares' as const,
  distEntreSurcosCM: '53',
  mail: 'ANA@MAIL.COM',
  telefono: '111',
};

const metrics = {
  ...EMPTY_METRICS,
  countTotal: 120,
  totalM: 45.678,
  cantidadTotalXHect: 18867.9,
  densidadM2: 1.88,
  densidadAcre: 7635.4,
  superficieM2: 48.419,
};

const gps = { lat: -34.603722, lon: -58.381592, available: true };

describe('legacy reports', () => {
  test('creates TXT and KML with hectare density, GPS and profile fields', async () => {
    const paths = await generateLegacyReports(profile, metrics, gps, 'es');
    const stamp = todayStamp();

    expect(paths.txtPath).toBe(`/mock/docs/ConteoGyD/Reportes/${stamp}-Reportes.txt`);
    expect(paths.kmlPath).toBe(`/mock/docs/ConteoGyD/Ubicaciones/${stamp}-Reportes.kml`);

    const txt = readMockFile(paths.txtPath);
    expect(txt).toContain('** Informes de Conteos realizados **');
    expect(txt).toContain('Nombre de la Empresa: GYD');
    expect(txt).toContain('Tipo de cultivo: Maíz');
    expect(txt).toContain('Unidad de cálculo: Hectáreas');
    expect(txt).toContain('Cantidad de Plantas total: 120');
    expect(txt).toContain('Cantidad de metros totales: 45.68 metros');
    expect(txt).toContain('Superficie relevada: 48.4 m²');
    expect(txt).toContain('Cantidad de Plantas por Hectárea: 18868');
    expect(txt).not.toContain('Espaciamiento');
    expect(txt).not.toContain('CV');
    expect(txt).toContain('Localización GPS (LAT, LONG): -34.603722, -58.381592');

    const kml = readMockFile(paths.kmlPath);
    expect(kml).toContain('<name>LA ESPERANZA - 12</name>');
    expect(kml).toContain('Unidades/hectarea: 18868');
    expect(kml).toContain('<coordinates>-58.381592,-34.603722</coordinates>');
  });

  test('uses acre and square-meter density lines for those unit choices', async () => {
    const acrePaths = await generateLegacyReports(
      { ...profile, unidades: 'acres' },
      metrics,
      gps,
      'en',
    );
    expect(readMockFile(acrePaths.txtPath)).toContain('Cantidad de Plantas por Acre: 7635');
    expect(readMockFile(acrePaths.kmlPath)).toContain('Unidades/acres: 7635');
    expect(readMockFile(acrePaths.txtPath)).toContain('Tipo de cultivo: Corn');

    const m2Paths = await generateLegacyReports(
      { ...profile, unidades: 'sqMeters' },
      metrics,
      gps,
      'es',
    );
    expect(readMockFile(m2Paths.txtPath)).toContain('Cantidad de Plantas por Metros²: 2');
    expect(readMockFile(m2Paths.kmlPath)).toContain('Unidades/metros²: 2');
  });

  test('appends a second count to the same daily TXT and KML files', async () => {
    const first = await generateLegacyReports(profile, metrics, gps, 'es');
    await generateLegacyReports(
      { ...profile, lote: '13', campo: 'A & B <norte>' },
      { ...metrics, countTotal: 8 },
      gps,
      'es',
    );

    const txt = readMockFile(first.txtPath);
    expect(txt.match(/Cantidad de Plantas total:/g)).toHaveLength(2);
    expect(txt).toContain('Nombre del lote: 13');

    const kml = readMockFile(first.kmlPath);
    expect(kml.match(/<Placemark>/g)).toHaveLength(2);
    expect(kml).toContain('A &amp; B &lt;norte&gt; - 13');
  });

  test('shareGeneratedReports opens the native sheet with both files', async () => {
    const paths = await generateLegacyReports(profile, metrics, gps, 'es');
    await shareGeneratedReports(paths);

    expect(getShareMock()).toHaveBeenCalledWith({
      title: 'Plant Counting G&D - Reportes',
      urls: [`file://${paths.txtPath}`, `file://${paths.kmlPath}`],
      failOnCancel: false,
    });
  });
});
