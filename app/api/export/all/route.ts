import { NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import * as XLSX from 'xlsx';
import { createClient, type Client } from '@/lib/supabase/server';
import { getMessages } from '@/lib/i18n/server';
import { fetchAllRows } from '@/lib/export/fetchAllRows';
import { buildFullWorkbook, type FullExportData } from '@/lib/export/fullWorkbook';
import type { Database, WorkspaceRole } from '@/lib/supabase/database.types';

export const maxDuration = 60;

type Tables = Database['public']['Tables'];
type WorkspaceTable =
  | 'expenses' | 'payments' | 'budgets' | 'reminders'
  | 'shopping_items' | 'categories' | 'notification_contacts';

const loadData = async (supabase: Client, userId: string): Promise<FullExportData> => {
  const { data: memberships, error } = await supabase
    .from('workspace_members')
    .select('role, workspaces(id, name)')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);

  const workspaces = ((memberships ?? []) as unknown as {
    role: WorkspaceRole;
    workspaces: { id: string; name: string } | null;
  }[]).flatMap((m) => (m.workspaces ? [{ ...m.workspaces, role: m.role }] : []));
  const ids = workspaces.map((w) => w.id);

  // Filtramos por los espacios del usuario además de RLS.
  const all = <T extends WorkspaceTable>(table: T): Promise<Tables[T]['Row'][]> =>
    fetchAllRows((from, to) =>
      supabase
        .from(table as WorkspaceTable)
        .select('*')
        .in('workspace_id', ids)
        .order('id')
        .range(from, to) as unknown as PromiseLike<{
          data: Tables[T]['Row'][] | null;
          error: { message: string } | null;
        }>,
    );

  const loadBalances = async (workspaceId: string) => {
    const { data, error: balancesError } = await supabase.rpc('workspace_balances', { ws_id: workspaceId });
    if (balancesError) throw new Error(balancesError.message);
    return (data ?? []).map((b) => ({ ...b, workspace_id: workspaceId }));
  };

  const [
    expenses, payments, budgets, reminders, shoppingItems, categories, contacts, splits, balances, settings,
  ] = await Promise.all([
    all('expenses'),
    all('payments'),
    all('budgets'),
    all('reminders'),
    all('shopping_items'),
    all('categories'),
    all('notification_contacts'),
    fetchAllRows((from, to) =>
      supabase
        .from('expense_splits')
        .select('expense_id, contact_id, amount, percentage, paid, expenses!inner(workspace_id)')
        .in('expenses.workspace_id', ids)
        .order('id')
        .range(from, to) as unknown as PromiseLike<{
          data: FullExportData['splits'] | null;
          error: { message: string } | null;
        }>,
    ),
    Promise.all(ids.map(loadBalances)),
    supabase.from('user_settings').select('timezone').eq('user_id', userId).maybeSingle(),
  ]);

  return {
    workspaces, expenses, payments, budgets, reminders, shoppingItems, categories, contacts, splits,
    balances: balances.flat(),
    timezone: (settings.data as { timezone: string } | null)?.timezone ?? 'America/Argentina/Buenos_Aires',
  };
};

/** Descarga completa: todos los espacios del usuario en un único Excel. */
export async function GET() {
  const t = await getMessages();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(t.export.not_authenticated, { status: 401 });

  try {
    const data = await loadData(supabase, user.id);
    const buf = XLSX.write(buildFullWorkbook(data, t), { type: 'buffer', bookType: 'xlsx', compression: true });
    const today = new Date().toISOString().slice(0, 10);
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="kumo-${today}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    // Preferimos fallar antes que entregar un archivo incompleto.
    Sentry.captureException(err);
    return new NextResponse(t.export.all.failed, { status: 500 });
  }
}
