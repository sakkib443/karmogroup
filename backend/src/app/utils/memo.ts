/**
 * Keeps the answer of a read that every visitor asks for, for a short while. Several asking at
 * once share one read. `clear()` after a save, so what was saved shows at once.
 */
export function memo<T>(ttlMs: number, load: () => Promise<T>) {
    let at = 0;
    let value: Promise<T> | null = null;
    return {
        get(): Promise<T> {
            if (value && Date.now() - at < ttlMs) return value;
            at = Date.now();
            const mine = load();
            value = mine;
            // A failed read is never kept.
            mine.catch(() => { if (value === mine) value = null; });
            return mine;
        },
        clear() { value = null; },
    };
}
