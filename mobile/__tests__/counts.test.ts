import { loadCountHistory, saveCountRecord } from '../src/services/counts';

describe('count history', () => {
  test('stores newest counts first', async () => {
    await saveCountRecord({
      id: '1',
      campo: 'LA ESPERANZA',
      lote: '12',
      cultivo: 'corn',
      fecha: '2026-12-20T10:00:00.000Z',
    });
    const next = await saveCountRecord({
      id: '2',
      campo: 'EL OMBU',
      lote: '3',
      cultivo: 'soy',
      fecha: '2026-12-21T10:00:00.000Z',
    });

    expect(next.map((item) => item.id)).toEqual(['2', '1']);
    await expect(loadCountHistory()).resolves.toHaveLength(2);
  });
});
