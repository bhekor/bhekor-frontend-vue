// Local tabs, counts and filters need the complete set of lightweight summaries.
export async function collectPages<T>(fetchPage: (page: number) => Promise<{ items: T[]; meta: { total_pages: number } }>): Promise<T[]> {
    const rows: T[] = [];
    for (let page = 1; ; page++) {
        const result = await fetchPage(page);
        rows.push(...result.items);
        if (page >= result.meta.total_pages || !result.items.length) return rows;
    }
}
