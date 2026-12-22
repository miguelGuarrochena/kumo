import { describe, expect, it } from 'vitest';
import { fetchAllRows } from './fetchAllRows';

const source = Array.from({ length: 2350 }, (_, i) => i);

describe('fetchAllRows', () => {
  it.each([1000, 400])('trae todo aunque el servidor corte en %i filas', async (serverMax) => {
    const rows = await fetchAllRows(async (from, to) => ({
      data: source.slice(from, Math.min(to + 1, from + serverMax)),
      error: null,
    }));
    expect(rows).toEqual(source);
  });

  it('falla si una página falla, en vez de devolver datos parciales', async () => {
    await expect(
      fetchAllRows(async (from) =>
        from === 0 ? { data: [1], error: null } : { data: null, error: { message: 'timeout' } },
      ),
    ).rejects.toThrow('timeout');
  });
});
