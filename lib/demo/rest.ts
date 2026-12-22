import type { Locale } from '@/lib/i18n/types';
import { buildDemoData } from './data';

type Row = Record<string, unknown>;

const READ_ONLY_MESSAGE: Record<Locale, string> = {
  es: 'Esto es una demo: los cambios no se guardan.',
  en: 'This is a demo: changes are not saved.',
};

const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

const getPath = (row: Row, path: string): unknown =>
  path.split('.').reduce<unknown>((v, key) => (v as Row | null | undefined)?.[key], row);

const compare = (a: unknown, b: unknown): number =>
  typeof a === 'number' ? a - Number(b) : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;

const parseList = (s: string): string[] =>
  s.replace(/^\(|\)$/g, '').split(',').map((v) => v.replace(/^"|"$/g, ''));

/** Evalúa un filtro de PostgREST (`eq.x`, `not.is.null`, `in.(a,b)`…). */
const matches = (value: unknown, filter: string): boolean => {
  const dot = filter.indexOf('.');
  const op = filter.slice(0, dot);
  const arg = filter.slice(dot + 1);
  if (op === 'not') return !matches(value, arg);
  if (op === 'is') return String(value ?? null) === arg;
  if (value === null || value === undefined) return false;
  switch (op) {
    case 'eq': return String(value) === arg;
    case 'neq': return String(value) !== arg;
    case 'gt': return compare(value, arg) > 0;
    case 'gte': return compare(value, arg) >= 0;
    case 'lt': return compare(value, arg) < 0;
    case 'lte': return compare(value, arg) <= 0;
    case 'in': return parseList(arg).includes(String(value));
    case 'ilike': {
      const pattern = arg.replace(/[.*+?^${}()|[\]\\]/g, (c) => (c === '*' ? '%' : `\\${c}`)).replace(/%/g, '.*').replace(/_/g, '.');
      return new RegExp(`^${pattern}$`, 'is').test(String(value));
    }
    default: throw new Error(`Filtro no soportado en la demo: ${op}`);
  }
};

/** Separa por comas que no estén dentro de paréntesis. */
const splitTopLevel = (s: string): string[] => s.split(/,(?![^(]*\))/);

const matchesOr = (row: Row, expression: string): boolean =>
  splitTopLevel(expression.slice(1, -1)).some((condition) => {
    const dot = condition.indexOf('.');
    return matches(row[condition.slice(0, dot)], condition.slice(dot + 1));
  });

const NOT_FILTERS = new Set(['select', 'order', 'limit', 'offset', 'columns', 'on_conflict']);

const query = (rows: Row[], params: URLSearchParams): { page: Row[]; total: number } => {
  let result = rows.filter((row) =>
    [...params].every(([key, value]) => {
      if (NOT_FILTERS.has(key)) return true;
      return key === 'or' ? matchesOr(row, value) : matches(getPath(row, key), value);
    }),
  );
  const order = (params.get('order') ?? '').split(',').filter(Boolean).map((o) => o.split('.'));
  if (order.length > 0) {
    result = [...result].sort((a, b) => {
      for (const [column, direction] of order) {
        const diff = compare(a[column!], b[column!]);
        if (diff !== 0) return direction === 'desc' ? -diff : diff;
      }
      return 0;
    });
  }
  const offset = Number(params.get('offset') ?? 0);
  const limit = Number(params.get('limit') ?? result.length);
  return { page: result.slice(offset, offset + limit), total: result.length };
};

/**
 * Responde como la API REST de Supabase, pero con datos de ejemplo en memoria.
 * Nunca sale a la red: todo lo que no sea una lectura conocida se rechaza.
 */
export const demoRest = async (request: Request, locale: Locale): Promise<Response> => {
  const url = new URL(request.url);
  const readOnly = () => json(403, { message: READ_ONLY_MESSAGE[locale], code: 'DEMO_READ_ONLY' });
  const path = /\/rest\/v1\/(.+)$/.exec(url.pathname)?.[1];
  if (!path) return readOnly();

  const data = buildDemoData(locale, new Date());

  if (path.startsWith('rpc/')) {
    const args = (await request.json().catch(() => ({}))) as { ws_id?: string };
    switch (path.slice(4)) {
      case 'workspace_balances': return json(200, data.balances(args.ws_id ?? ''));
      case 'get_workspace_members': return json(200, data.members(args.ws_id ?? ''));
      case 'cleanup_duplicate_self_contacts': return json(200, 0);
      default: return readOnly();
    }
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') return readOnly();

  const { page, total } = query(data.tables[path] ?? [], url.searchParams);
  if (request.headers.get('accept')?.includes('vnd.pgrst.object')) {
    return page.length === 1
      ? json(200, page[0])
      : json(406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object', details: `The result contains ${page.length} rows` });
  }
  const range = { 'Content-Range': `${page.length > 0 ? `0-${page.length - 1}` : '*'}/${total}` };
  return request.method === 'HEAD'
    ? new Response(null, { status: 200, headers: range })
    : json(200, page, range);
};
