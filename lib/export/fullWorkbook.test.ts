import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import es from '@/lib/i18n/messages/es.json';
import en from '@/lib/i18n/messages/en.json';
import { buildFullWorkbook, type FullExportData } from './fullWorkbook';

const expense = (over: Partial<FullExportData['expenses'][number]>): FullExportData['expenses'][number] => ({
  id: 'e1', user_id: 'u1', workspace_id: 'w1', category_id: 'c1', amount: 100, currency: 'ARS',
  description: 'Cena', expense_date: '2026-12-01', due_date: null, is_recurring: false, recurrence_type: null,
  paid: true, kind: 'expense', notify_contact_ids: [], next_occurrence: null, parent_id: null, split_mode: null,
  paid_by_contact_id: null, items_breakdown: null, created_at: '', ...over,
});

const contact = (id: string, name: string): FullExportData['contacts'][number] => ({
  id, name, user_id: 'u1', workspace_id: 'w1', phone: null, mp_alias: null, mp_payment_link: null,
  relationship: 'friend', is_self: false, is_split_only: false, verified: false, created_at: '',
});

const empty: FullExportData = {
  workspaces: [], expenses: [], splits: [], balances: [], payments: [], budgets: [], reminders: [],
  shoppingItems: [], categories: [], contacts: [], timezone: 'America/Argentina/Buenos_Aires',
};

const data: FullExportData = {
  ...empty,
  workspaces: [{ id: 'w1', name: 'Casa', role: 'admin' }, { id: 'w2', name: 'Viaje', role: 'reader' }],
  categories: [{ id: 'c1', user_id: 'u1', workspace_id: 'w1', name: 'Alquiler', icon: '', color: '', kind: 'expense', created_at: '' }],
  contacts: [contact('p1', 'Ana'), contact('p2', 'Beto'), contact('p3', 'Caro')],
  expenses: [
    expense({ id: 'e1', split_mode: 'equal', paid_by_contact_id: 'p1' }),
    expense({ id: 'e2', workspace_id: 'w2', kind: 'income', category_id: null, description: '=1+1', expense_date: '2026-12-05' }),
    expense({
      id: 'e3', amount: 50, split_mode: 'percentage', expense_date: '2026-11-01',
      items_breakdown: [{ name: 'Pizza', price: 50, contact_ids: ['p1', 'p2'] }],
    }),
  ],
  splits: [
    ...['p1', 'p2', 'p3'].map((id) => ({ expense_id: 'e1', contact_id: id, amount: null, percentage: null, paid: false })),
    { expense_id: 'e3', contact_id: 'p2', amount: null, percentage: 30, paid: true },
  ],
  balances: [{ workspace_id: 'w1', contact_name: 'Ana', net_amount: -66.67, currency: 'ARS' }],
  payments: [{
    id: 'x', workspace_id: 'w1', from_contact_id: 'p2', to_contact_id: 'p1', amount: 10, currency: 'ARS',
    note: null, paid_at: '2026-12-02T01:30:00Z', created_at: '',
  }],
  budgets: [{ id: 'b', workspace_id: 'w1', category_id: null, amount: 900, currency: 'ARS', created_at: '', updated_at: '' }],
};

/** Escribe y relee el archivo, como lo abriría el usuario. */
const sheets = (d: FullExportData, messages = es) => {
  const wb = XLSX.read(XLSX.write(buildFullWorkbook(d, messages), { type: 'buffer', bookType: 'xlsx' }));
  return Object.fromEntries(
    wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n]!, { header: 1 })]),
  );
};

describe('buildFullWorkbook', () => {
  it('junta los movimientos de todos los espacios', () => {
    const rows = sheets(data)['Gastos e ingresos']!;
    expect(rows).toHaveLength(4);
    expect(rows[1]!.slice(0, 5)).toEqual(['Viaje', '2026-12-05', 'Ingreso', '', '=1+1']);
    expect(rows[2]![0]).toBe('Casa');
    expect(rows[2]![10]).toBe('Ana');
  });

  it('calcula la parte de cada persona', () => {
    const rows = sheets(data)['Divisiones']!.slice(1);
    expect(rows.map((r) => [r[6], r[7]])).toEqual([
      ['Ana', 33.33], ['Beto', 33.33], ['Caro', 33.33], ['Beto', 15],
    ]);
  });

  it('exporta items, saldos, pagos en hora local y tope total', () => {
    const s = sheets(data);
    expect(s['Detalle por item']![1]).toEqual(['Casa', '2026-11-01', 'Cena', 'Pizza', 50, 'ARS', 'Ana, Beto']);
    expect(s['Saldos']![1]).toEqual(['Casa', 'Ana', 'Le deben', 66.67, 'ARS']);
    expect(s['Pagos']![1]!.slice(0, 4)).toEqual(['Casa', '2026-12-01', 'Beto', 'Ana']);
    expect(s['Presupuestos']![1]).toEqual(['Casa', 'Total del mes', 900, 'ARS']);
  });

  it.each([['es', es], ['en', en]] as const)('genera las 11 hojas sin datos (%s)', (_, messages) => {
    expect(Object.keys(sheets(empty, messages))).toHaveLength(11);
  });

  it('no se rompe con textos más largos que una celda de Excel', () => {
    expect(() => sheets({ ...data, expenses: [expense({ description: 'a'.repeat(40000) })] })).not.toThrow();
  });
});
