import { buildFieldDataCsv, findFieldData, openFieldData } from '../src/services/fieldData';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_PROFILE,
  EMPTY_METRICS,
  type PlantRecord,
} from '../src/types/app';
import { getFsEntries, getOpenFileMock, getShareMock } from './helpers';

const plant = (furrow: PlantRecord['furrow'], posPx: number): PlantRecord => ({
  furrow,
  posPx,
  x: 100,
  y: 460,
  w: 40,
  h: 50,
  plants: 1,
  areaPx: 1000,
  greenPx: 800,
});

describe('field validation data', () => {
  test('finds the file of counts saved before the file name was stored', async () => {
    const dir = '/mock/docs/ConteoGyD/Datos';
    getFsEntries().set(dir, { type: 'dir' });
    for (const time of ['133712', '134105']) {
      getFsEntries().set(`${dir}/2026-12-28-${time}-Datos.csv`, { type: 'file', content: '' });
    }
    const record = (fecha: Date) => ({
      id: '1',
      campo: 'A',
      lote: '1',
      cultivo: 'corn' as const,
      fecha: fecha.toISOString(),
    });

    await expect(findFieldData(record(new Date(2026, 11, 28, 13, 41, 4)))).resolves.toBe(
      `${dir}/2026-12-28-134105-Datos.csv`,
    );
    await expect(findFieldData(record(new Date(2026, 11, 28, 13, 39, 0)))).resolves.toBeNull();
  });

  test('falls back to the share sheet when no app can open the file', async () => {
    getOpenFileMock().mockRejectedValueOnce(new Error('ENOAPP'));
    await openFieldData('/mock/a.csv');
    expect(getShareMock()).toHaveBeenLastCalledWith(
      expect.objectContaining({ urls: ['file:///mock/a.csv'] }),
    );
  });

  test('lists each furrow by position with the distance to the previous plant', () => {
    const csv = buildFieldDataCsv(
      { ...DEFAULT_PROFILE, campo: 'A;B', lote: '12', distEntreSurcosCM: '52.5' },
      { ...EMPTY_METRICS, countTotal: 3, totalM: 10.456, superficieM2: 10.98 },
      {
        estimatedPx: 100,
        cmPerPx: 0.5,
        barsCmPerPx: 0.48,
        separationPx: 105,
        separationTopPx: 100,
        separationBottomPx: 110,
        plants: [plant('left', 36.4), plant('right', 10), plant('left', 0)],
      },
      { lat: -34.6, lon: -58.3, available: true },
      DEFAULT_CALIBRATION,
    );

    expect(csv).toContain('campo;A B\n');
    expect(csv).toContain('distancia_entre_surcos_cm;52,5\n');
    expect(csv).toContain('metros;10,46\n');
    expect(csv).toContain('metros_estimados;0,50\n');
    expect(csv).toContain('espaciamiento_promedio_cm;18,2\n');
    expect(csv).toContain('cv_promedio_pct;\n');
    expect(csv).toContain('espaciamiento_izquierdo_cm;18,2\n');
    expect(csv).toContain('cv_izquierdo_pct;\n');
    expect(csv).toContain('espaciamiento_derecho_cm;\n');
    expect(csv).toContain('sospechas_doble;0\n');
    expect(csv).toContain('escala_origen;surcos\n');
    expect(csv).toContain('separacion_abajo_px;110,0\n');
    expect(csv.trimEnd().split('\n').slice(-3)).toEqual([
      '1;izquierdo;0,0;;20,0;25,0;250,0;200,0;1;120,0;0',
      '2;izquierdo;18,2;18,2;20,0;25,0;250,0;200,0;1;120,0;0',
      '1;derecho;5,0;;20,0;25,0;250,0;200,0;1;120,0;0',
    ]);
  });
});
