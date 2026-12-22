const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Trae todas las filas de una consulta, página por página. Supabase corta cada
 * respuesta en su "max rows" sin avisar, así que seguimos hasta recibir una
 * página vacía en vez de asumir el tamaño. La consulta tiene que tener un orden
 * estable (por id) para no repetir ni saltear filas.
 */
export const fetchAllRows = async <T>(
  getPage: (from: number, to: number) => Page<T>,
): Promise<T[]> => {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await getPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
};
