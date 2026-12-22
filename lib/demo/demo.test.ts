// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATEGORIES } from '@/lib/categoryLabels';
import { isApiAllowedInDemo } from './mode';
import { createDemoClient } from './server';

afterEach(() => vi.unstubAllGlobals());

describe('cliente de la demo', () => {
  const db = createDemoClient('es');

  it('lee con filtros, orden, límite y conteo, sin salir a la red', async () => {
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    const { data: spaces } = await db.from('workspaces').select('*').order('name');
    const home = spaces!.find((w) => w.name === 'Casa')!.id;
    const { data, error } = await db.from('expenses').select('*, categories(name)')
      .eq('workspace_id', home).eq('kind', 'expense').gte('amount', 50000).not('category_id', 'is', null)
      .order('amount', { ascending: false }).limit(5);
    expect(error).toBeNull();
    expect(data).toHaveLength(5);
    expect(data!.every((e) => e.amount >= 50000 && e.workspace_id === home)).toBe(true);
    expect(data![0]!.amount).toBeGreaterThanOrEqual(data![4]!.amount);
    const { count } = await db.from('expenses').select('*', { count: 'exact', head: true });
    expect(count).toBeGreaterThan(100);
    expect(network).not.toHaveBeenCalled();
  });

  it('busca por texto o categoría', async () => {
    const { data: cats } = await db.from('categories').select('*').eq('name', DEFAULT_CATEGORIES[4].name);
    const { data } = await db.from('expenses').select('*')
      .or(`description.ilike.%cabaña%,category_id.in.(${cats!.map((c) => c.id).join(',')})`);
    expect(new Set(data!.map((e) => e.description))).toEqual(new Set(['Cabaña', 'Farmacia']));
  });

  it('los saldos cierran en cero', async () => {
    const { data: spaces } = await db.from('workspaces').select('*');
    for (const w of spaces!) {
      const { data } = await db.rpc('workspace_balances', { ws_id: w.id });
      expect(data!.length).toBeGreaterThan(0);
      expect(data!.reduce((sum, b) => sum + b.net_amount, 0)).toBeCloseTo(0);
    }
  });

  it('rechaza cualquier escritura', async () => {
    const results = await Promise.all([
      db.from('shopping_items').delete().eq('bought', true),
      db.from('expenses').update({ paid: true }).eq('currency', 'ARS'),
      db.from('workspaces').insert({ owner_id: 'x' }),
      db.rpc('delete_my_account'),
    ]);
    for (const { error } of results) expect(error?.message).toContain('demo');
  });
});

describe('isApiAllowedInDemo', () => {
  it('solo deja pasar lo que no toca servicios reales', () => {
    expect(isApiAllowedInDemo('/api/export/all')).toBe(true);
    for (const p of ['/api/ocr', '/api/nlp-expense', '/api/billing/cancel', '/api/push/test', '/api/notify']) {
      expect(isApiAllowedInDemo(p)).toBe(false);
    }
  });
});
