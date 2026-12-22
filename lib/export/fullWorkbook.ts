import * as XLSX from 'xlsx';
import { categoryDisplayName } from '@/lib/categoryLabels';
import type { Messages } from '@/lib/i18n/types';
import type { Database, WorkspaceRole } from '@/lib/supabase/database.types';

type Tables = Database['public']['Tables'];
type Row<T extends keyof Tables> = Tables[T]['Row'];

export type FullExportData = {
  workspaces: { id: string; name: string; role: WorkspaceRole }[];
  expenses: Row<'expenses'>[];
  splits: Pick<Row<'expense_splits'>, 'expense_id' | 'contact_id' | 'amount' | 'percentage' | 'paid'>[];
  balances: { workspace_id: string; contact_name: string; net_amount: number; currency: string }[];
  payments: Row<'payments'>[];
  budgets: Row<'budgets'>[];
  reminders: Row<'reminders'>[];
  shoppingItems: Row<'shopping_items'>[];
  categories: Row<'categories'>[];
  contacts: Row<'notification_contacts'>[];
  timezone: string;
};

type Cell = string | number;

// Límite de caracteres por celda de Excel: pasarlo hace fallar todo el archivo.
const MAX_CELL_CHARS = 32767;

const round2 = (n: number): number => Math.round(n * 100) / 100;

const localDay = (timestamp: string, timeZone: string): string => {
  const format = (tz: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(timestamp));
  try {
    return format(timeZone);
  } catch {
    return format('UTC');
  }
};

/** Un Excel con todos los espacios del usuario y una hoja por tema. */
export const buildFullWorkbook = (data: FullExportData, t: Messages): XLSX.WorkBook => {
  const e = t.export;
  const a = e.all;
  const wb = XLSX.utils.book_new();

  const workspaceNames = new Map(data.workspaces.map((w) => [w.id, w.name]));
  const categoryNames = new Map(data.categories.map((c) => [c.id, categoryDisplayName(c.name, t)]));
  const contactNames = new Map(data.contacts.map((c) => [c.id, c.name]));
  const expenses = [...data.expenses].sort((x, y) => y.expense_date.localeCompare(x.expense_date));

  const ws = (id: string): string => workspaceNames.get(id) ?? '';
  const contact = (id: string | null): string => (id ? contactNames.get(id) ?? '' : '');
  const contactList = (ids: string[] | null): string => (ids ?? []).map(contact).filter(Boolean).join(', ');
  const category = (id: string | null): string => (id ? categoryNames.get(id) ?? '' : '');
  const yesNo = (v: boolean): string => (v ? t.common.yes : t.common.no);
  const paidLabel = (v: boolean): string => (v ? t.expenses.paid : t.expenses.pending);
  const kindLabel = (k: 'expense' | 'income'): string =>
    k === 'income' ? t.expenses.kind_income : t.expenses.kind_expense;
  const recurrence = {
    weekly: t.expenses.recurrence_weekly,
    monthly: t.expenses.recurrence_monthly,
    yearly: t.expenses.recurrence_yearly,
  };
  const reminderType = {
    medical: t.reminders.wa_type_medical,
    birthday: t.reminders.wa_type_birthday,
    generic: t.reminders.wa_type_generic,
  };

  const addSheet = (name: string, headers: string[], rows: Cell[][]) => {
    const cells = [headers, ...rows].map((row) =>
      row.map((v) => (typeof v === 'string' ? v.slice(0, MAX_CELL_CHARS) : v)),
    );
    const sheet = XLSX.utils.aoa_to_sheet(cells);
    sheet['!cols'] = headers.map((h) => ({ wch: Math.max(14, h.length + 2) }));
    XLSX.utils.book_append_sheet(wb, sheet, name);
  };

  addSheet(
    a.sheet_workspaces,
    [a.col_workspace, a.col_role],
    data.workspaces.map((w) => [w.name, w.role === 'admin' ? a.role_admin : a.role_reader]),
  );

  addSheet(
    a.sheet_movements,
    [a.col_workspace, e.col_date, e.col_type, e.col_due, e.col_description, e.col_category,
      e.col_amount, e.col_currency, e.col_status, e.col_recurring, a.col_paid_by],
    expenses.map((x) => [
      ws(x.workspace_id), x.expense_date, kindLabel(x.kind), x.due_date ?? '', x.description ?? '',
      category(x.category_id), Number(x.amount), x.currency, paidLabel(x.paid),
      x.is_recurring ? (x.recurrence_type ? recurrence[x.recurrence_type] : t.common.yes) : t.common.no,
      contact(x.paid_by_contact_id),
    ]),
  );

  const splitsByExpense = new Map<string, FullExportData['splits']>();
  for (const s of data.splits) {
    const list = splitsByExpense.get(s.expense_id);
    if (list) list.push(s);
    else splitsByExpense.set(s.expense_id, [s]);
  }
  addSheet(
    a.sheet_splits,
    [a.col_workspace, e.col_date, e.col_description, a.col_expense_total, e.col_currency,
      a.col_paid_by, a.col_person, a.col_share, e.col_status],
    expenses.flatMap((x) => {
      const splits = splitsByExpense.get(x.id) ?? [];
      return splits.map((s) => {
        // Misma regla que el RPC workspace_balances.
        let share: Cell = '';
        if (s.amount !== null) share = Number(s.amount);
        else if (x.split_mode === 'equal') share = round2(Number(x.amount) / splits.length);
        else if (x.split_mode === 'percentage') share = round2((Number(x.amount) * Number(s.percentage ?? 0)) / 100);
        return [
          ws(x.workspace_id), x.expense_date, x.description ?? '', Number(x.amount), x.currency,
          contact(x.paid_by_contact_id), contact(s.contact_id), share, paidLabel(s.paid),
        ];
      });
    }),
  );

  addSheet(
    a.sheet_items,
    [a.col_workspace, e.col_date, e.col_description, a.col_item, a.col_price, e.col_currency, a.col_people],
    expenses.flatMap((x) =>
      (x.items_breakdown ?? []).map((i) => [
        ws(x.workspace_id), x.expense_date, x.description ?? '', i.name, Number(i.price), x.currency,
        contactList(i.contact_ids),
      ]),
    ),
  );

  addSheet(
    a.sheet_balances,
    [a.col_workspace, a.col_person, a.col_situation, e.col_amount, e.col_currency],
    data.balances.map((b) => [
      ws(b.workspace_id), b.contact_name, b.net_amount > 0 ? a.owes : a.is_owed,
      round2(Math.abs(Number(b.net_amount))), b.currency,
    ]),
  );

  addSheet(
    a.sheet_payments,
    [a.col_workspace, e.col_date, a.col_from, a.col_to, e.col_amount, e.col_currency, a.col_note],
    data.payments.map((p) => [
      ws(p.workspace_id), localDay(p.paid_at, data.timezone), contact(p.from_contact_id),
      contact(p.to_contact_id), Number(p.amount), p.currency, p.note ?? '',
    ]),
  );

  addSheet(
    a.sheet_budgets,
    [a.col_workspace, e.col_category, a.col_monthly_cap, e.col_currency],
    data.budgets.map((b) => [
      ws(b.workspace_id), b.category_id ? category(b.category_id) : t.budgets.overall, Number(b.amount), b.currency,
    ]),
  );

  addSheet(
    a.sheet_reminders,
    [a.col_workspace, e.col_date, a.col_time, a.col_title, e.col_description, e.col_type,
      e.col_recurring, a.col_notify_days, a.col_people],
    [...data.reminders]
      .sort((x, y) => x.reminder_date.localeCompare(y.reminder_date))
      .map((r) => [
        ws(r.workspace_id), r.reminder_date, (r.reminder_time ?? '').slice(0, 5), r.title, r.description ?? '',
        reminderType[r.reminder_type], yesNo(r.is_recurring), r.notify_days_before, contactList(r.notify_contact_ids),
      ]),
  );

  addSheet(
    a.sheet_shopping,
    [a.col_workspace, a.col_list, a.col_item, a.col_quantity, a.col_bought],
    [...data.shoppingItems]
      .sort((x, y) => x.list_name.localeCompare(y.list_name) || x.position - y.position)
      .map((i) => [
        ws(i.workspace_id), i.list_name, i.name, [i.quantity, i.unit].filter(Boolean).join(' '), yesNo(i.bought),
      ]),
  );

  addSheet(
    a.sheet_categories,
    [a.col_workspace, a.col_name, e.col_type],
    data.categories.map((c) => [ws(c.workspace_id), categoryDisplayName(c.name, t), kindLabel(c.kind)]),
  );

  addSheet(
    a.sheet_contacts,
    [a.col_workspace, a.col_name, a.col_phone, a.col_mp_alias, a.col_mp_link],
    data.contacts.map((c) => [
      ws(c.workspace_id), c.name, c.phone ?? '', c.mp_alias ?? '', c.mp_payment_link ?? '',
    ]),
  );

  return wb;
};
