/** ?page and ?limit as whole numbers a database can use, whatever was sent. */
export function paging(query: Record<string, unknown>, usual: number, most: number): { page: number; limit: number } {
    const whole = (v: unknown, other: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : other; };
    return { page: Math.min(1_000_000, whole(query.page, 1)), limit: Math.min(most, whole(query.limit, usual)) };
}
