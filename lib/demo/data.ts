import type { Locale } from '@/lib/i18n/types';
import { toIsoLocal } from '@/lib/date';
import { DEFAULT_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/lib/categoryLabels';
import type { Database, WorkspaceRole } from '@/lib/supabase/database.types';

type Tables = Database['public']['Tables'];
type Row<T extends keyof Tables> = Tables[T]['Row'];
type Expense = Row<'expenses'>;

/** Ids con forma de UUID: los schemas de la app los validan. */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

export const DEMO_USER_ID = id(1);
const PARTNER_USER_ID = id(2);
const HOME = id(10);
const TRIP = id(11);
const CREATED_AT = '2025-01-01T12:00:00.000Z';

export type DemoData = ReturnType<typeof buildDemoData>;

/** Datos de ejemplo relativos a `now`, para que la demo siempre se vea actual. */
export const buildDemoData = (locale: Locale, now: Date) => {
  const L = (es: string, en: string): string => (locale === 'en' ? en : es);
  const today = toIsoLocal(now);
  const inDays = (n: number): string =>
    toIsoLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));

  const user = {
    id: DEMO_USER_ID,
    email: 'demo@example.com',
    user_metadata: { full_name: 'Martina' },
    app_metadata: {},
    aud: 'authenticated',
    created_at: CREATED_AT,
  };

  const workspaces: Row<'workspaces'>[] = [
    { id: HOME, name: L('Casa', 'Home'), owner_id: DEMO_USER_ID, icon: 'home', color: 'sky', created_at: CREATED_AT },
    { id: TRIP, name: L('Viaje al sur', 'Trip south'), owner_id: DEMO_USER_ID, icon: 'plane', color: 'mint', created_at: CREATED_AT },
  ];
  const member = (workspace_id: string, user_id: string, role: WorkspaceRole, joined_at: string): Row<'workspace_members'> =>
    ({ workspace_id, user_id, role, invited_by: null, joined_at });
  const workspaceMembers = [
    member(HOME, DEMO_USER_ID, 'admin', CREATED_AT),
    member(TRIP, DEMO_USER_ID, 'admin', '2025-06-01T12:00:00.000Z'),
    member(HOME, PARTNER_USER_ID, 'reader', '2025-02-01T12:00:00.000Z'),
  ];
  const people = [
    { user_id: DEMO_USER_ID, email: user.email, full_name: 'Martina' },
    { user_id: PARTNER_USER_ID, email: 'sofi@example.com', full_name: 'Sofi' },
  ];

  const categories: Row<'categories'>[] = [HOME, TRIP].flatMap((workspace_id, w) =>
    [
      ...DEFAULT_CATEGORIES.map((c) => ({ ...c, kind: 'expense' as const })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, kind: 'income' as const })),
    ].map((c, i) => ({ ...c, id: id(100 + w * 20 + i), user_id: DEMO_USER_ID, workspace_id, created_at: CREATED_AT })),
  );
  const category = (workspaceId: string, name: string): string =>
    categories.find((c) => c.workspace_id === workspaceId && c.name === name)!.id;

  const contact = (
    n: number, workspace_id: string, name: string,
    relationship: Row<'notification_contacts'>['relationship'], phone: string | null,
  ): Row<'notification_contacts'> => ({
    id: id(n), workspace_id, name, relationship, phone, user_id: DEMO_USER_ID, mp_alias: null,
    mp_payment_link: null, is_self: relationship === 'self', is_split_only: false, verified: false, created_at: CREATED_AT,
  });
  const contacts = [
    contact(200, HOME, L('Yo', 'Me'), 'self', '+5491100000000'),
    contact(201, HOME, 'Sofi', 'partner', '+5491100000001'),
    contact(202, HOME, 'Mateo', 'friend', null),
    contact(210, TRIP, L('Yo', 'Me'), 'self', '+5491100000000'),
    contact(211, TRIP, 'Lucas', 'friend', null),
  ];

  const expenses: Expense[] = [];
  const splits: Row<'expense_splits'>[] = [];

  const add = (e: Pick<Expense, 'amount' | 'description' | 'expense_date'> & Partial<Expense> & { cat: string }): Expense => {
    const { cat, ...rest } = e;
    const workspace_id = e.workspace_id ?? HOME;
    const row: Expense = {
      id: id(1000 + expenses.length), user_id: DEMO_USER_ID, workspace_id, category_id: category(workspace_id, cat),
      currency: 'ARS', due_date: null, is_recurring: false, recurrence_type: null, paid: true, kind: 'expense',
      notify_contact_ids: [], next_occurrence: null, parent_id: null, split_mode: null, paid_by_contact_id: null,
      items_breakdown: null, created_at: `${e.expense_date}T12:00:00.000Z`, ...rest,
    };
    expenses.push(row);
    return row;
  };
  const splitEqually = (e: Expense, payerId: string, contactIds: string[]) => {
    e.split_mode = 'equal';
    e.paid_by_contact_id = payerId;
    for (const contact_id of contactIds) {
      splits.push({
        id: id(5000 + splits.length), expense_id: e.id, contact_id, amount: null, percentage: null,
        paid: contact_id === payerId, created_at: e.created_at,
      });
    }
  };

  // Un año de movimientos, con variación fija para que los gráficos no sean planos.
  for (let back = 11; back >= 0; back--) {
    const vary = (base: number, seed: number): number =>
      Math.round((base * (1 - back * 0.018) * (0.88 + ((back * 7 + seed * 5) % 9) * 0.03)) / 100) * 100;
    const monthly: (Parameters<typeof add>[0] & { day: number })[] = (
      [
        [1, 'Sueldo', L('Sueldo', 'Salary'), 1850000, 'income'],
        [1, 'Alquiler', L('Alquiler', 'Rent'), 520000, 'expense'],
        [3, 'Supermercado', L('Compra grande', 'Big grocery run'), 98000, 'expense'],
        [5, 'Servicios', L('Internet', 'Internet'), 32000, 'expense'],
        [6, 'Transporte', L('Carga SUBE', 'Transit card'), 15000, 'expense'],
        [9, 'Servicios', L('Luz', 'Electricity'), 41000, 'expense'],
        [11, 'Supermercado', L('Verdulería', 'Greengrocer'), 23000, 'expense'],
        [14, 'Salud', L('Farmacia', 'Pharmacy'), 18500, 'expense'],
        [16, 'Supermercado', L('Supermercado', 'Supermarket'), 74000, 'expense'],
        [18, 'Transporte', L('Nafta', 'Gas'), 46000, 'expense'],
        [20, 'Otros', L('Cine', 'Movies'), 21000, 'expense'],
        [22, 'Freelance', L('Proyecto freelance', 'Freelance project'), 240000, 'income'],
        [24, 'Supermercado', L('Supermercado', 'Supermarket'), 69000, 'expense'],
        [27, 'Otros', L('Regalo de cumpleaños', 'Birthday gift'), 27000, 'expense'],
      ] as const
    ).map(([day, cat, description, base, kind], seed) => ({
      day, cat, description, kind,
      amount: cat === 'Sueldo' || cat === 'Alquiler' ? base : vary(base, seed),
      expense_date: toIsoLocal(new Date(now.getFullYear(), now.getMonth() - back, day)),
    }));
    for (const { day: _day, ...e } of monthly) {
      if (e.expense_date <= today) add(e);
    }
  }

  // Lo reciente y lo que vence pronto, para que el inicio tenga contenido cualquier día.
  add({ cat: 'Supermercado', description: L('Panadería', 'Bakery'), amount: 6800, expense_date: today });
  splitEqually(
    add({ cat: 'Otros', description: L('Cena con amigos', 'Dinner with friends'), amount: 84000, expense_date: inDays(-1) }),
    id(200), [id(200), id(201), id(202)],
  );
  splitEqually(
    add({ cat: 'Transporte', description: L('Taxi al aeropuerto', 'Airport taxi'), amount: 26000, expense_date: inDays(-4) }),
    id(202), [id(200), id(202)],
  );
  add({ cat: 'Servicios', description: L('Gas', 'Gas bill'), amount: 28500, expense_date: today, due_date: inDays(3), paid: false });
  add({
    cat: 'Servicios', description: L('Celular', 'Phone plan'), amount: 19900, expense_date: today, due_date: inDays(6),
    paid: false, is_recurring: true, recurrence_type: 'monthly',
  });
  splitEqually(
    add({ workspace_id: TRIP, cat: 'Alquiler', description: L('Cabaña', 'Cabin'), amount: 310000, expense_date: inDays(-20) }),
    id(210), [id(210), id(211)],
  );
  add({ workspace_id: TRIP, cat: 'Transporte', description: L('Pasajes', 'Bus tickets'), amount: 145000, expense_date: inDays(-25) });

  const budgets: Row<'budgets'>[] = (
    [[null, 1200000], ['Supermercado', 300000], ['Transporte', 80000], ['Servicios', 130000]] as const
  ).map(([name, amount], i) => ({
    id: id(300 + i), workspace_id: HOME, category_id: name ? category(HOME, name) : null, amount, currency: 'ARS',
    created_at: CREATED_AT, updated_at: CREATED_AT,
  }));

  const reminders: Row<'reminders'>[] = (
    [
      [2, '10:30:00', 'medical', L('Turno con el dentista', 'Dentist appointment')],
      [5, null, 'birthday', L('Cumpleaños de Sofi', "Sofi's birthday")],
      [12, '18:00:00', 'generic', L('Reunión de consorcio', 'Building meeting')],
      [24, null, 'generic', L('Renovar el seguro del auto', 'Renew car insurance')],
      [-9, '09:00:00', 'medical', L('Análisis de sangre', 'Blood test')],
    ] as const
  ).map(([days, reminder_time, reminder_type, title], i) => ({
    id: id(400 + i), user_id: DEMO_USER_ID, workspace_id: HOME, title, description: null, reminder_date: inDays(days),
    reminder_time, reminder_type, is_recurring: reminder_type === 'birthday', notify_days_before: 1,
    notify_contact_ids: [id(200)], last_notified_at: null, created_at: CREATED_AT,
  }));

  const shoppingItems: Row<'shopping_items'>[] = (
    [
      ['Supermercado', L('Leche', 'Milk'), '2', 'L', false],
      ['Supermercado', L('Café', 'Coffee'), '1', 'paq.', false],
      ['Supermercado', L('Tomates', 'Tomatoes'), '1', 'kg', false],
      ['Supermercado', L('Pan', 'Bread'), null, null, true],
      ['Farmacia', L('Protector solar', 'Sunscreen'), '1', null, false],
      ['Ferretería', L('Lamparitas', 'Light bulbs'), '3', null, false],
    ] as const
  ).map(([list_name, name, quantity, unit, bought], position) => ({
    id: id(450 + position), user_id: DEMO_USER_ID, workspace_id: HOME, list_name, name, quantity, unit, bought, position,
    created_at: CREATED_AT,
  }));

  const payments: Row<'payments'>[] = [{
    id: id(480), workspace_id: HOME, from_contact_id: id(201), to_contact_id: id(200), amount: 10000, currency: 'ARS',
    note: L('Transferencia', 'Transfer'), paid_at: now.toISOString(), created_at: now.toISOString(),
  }];

  const userSettings: Row<'user_settings'>[] = [{
    user_id: DEMO_USER_ID, workspace_id: HOME, whatsapp_number: null, whatsapp_verified: false, notify_expenses: true,
    notify_reminders: true, notify_budgets: true, notify_birthdays: true, notify_recurring: true, default_currency: 'ARS',
    timezone: 'America/Argentina/Buenos_Aires', onboarded: true, calendar_feed_version: 0,
    google_calendar_refresh_token: null, google_calendar_connected_at: null, google_calendar_last_sync_at: null,
    google_calendar_sync_error: null, updated_at: CREATED_AT,
  }];

  /** Mismo criterio que el RPC workspace_balances: positivo = debe. */
  const balances = (workspaceId: string) => {
    const net = new Map<string, number>();
    const sum = (contactId: string, n: number) => net.set(contactId, (net.get(contactId) ?? 0) + n);
    for (const e of expenses) {
      if (e.workspace_id !== workspaceId || !e.paid_by_contact_id) continue;
      const parts = splits.filter((s) => s.expense_id === e.id);
      for (const s of parts) {
        if (s.contact_id === e.paid_by_contact_id) continue;
        sum(s.contact_id, e.amount / parts.length);
        sum(e.paid_by_contact_id, -e.amount / parts.length);
      }
    }
    for (const p of payments) {
      if (p.workspace_id !== workspaceId) continue;
      sum(p.from_contact_id, -p.amount);
      sum(p.to_contact_id, p.amount);
    }
    return [...net].filter(([, n]) => Math.abs(n) > 0.01).sort((a, b) => b[1] - a[1]).map(([contact_id, net_amount]) => ({
      contact_id, contact_name: contacts.find((c) => c.id === contact_id)!.name, net_amount, currency: 'ARS',
    }));
  };

  const members = (workspaceId: string) =>
    workspaceMembers.filter((m) => m.workspace_id === workspaceId).map((m) => ({
      ...people.find((p) => p.user_id === m.user_id)!, role: m.role, joined_at: m.joined_at,
    }));

  // Las relaciones van siempre embebidas: la demo ignora el `select`.
  const tables: Record<string, Record<string, unknown>[]> = {
    workspaces,
    workspace_members: workspaceMembers
      // Por RLS un usuario ve a los demás miembros, pero la app solo necesita los propios.
      .filter((m) => m.user_id === DEMO_USER_ID)
      .map((m) => ({ ...m, workspaces: workspaces.find((w) => w.id === m.workspace_id) })),
    categories,
    expenses: expenses.map((e) => ({ ...e, categories: categories.find((c) => c.id === e.category_id) ?? null })),
    expense_splits: splits.map((s) => ({
      ...s,
      expenses: expenses.find((e) => e.id === s.expense_id),
      notification_contacts: contacts.find((c) => c.id === s.contact_id),
    })),
    notification_contacts: contacts,
    budgets, reminders, payments,
    shopping_items: shoppingItems,
    user_settings: userSettings,
  };

  return { user, tables, balances, members };
};
