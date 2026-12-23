/** A mobile number as customers and old orders have written it, for an exact (indexed) search. */
export const localPhone = (raw: unknown): string => {
    const d = String(raw || '').replace(/\D/g, '');
    return d.startsWith('880') ? d.slice(2) : d;
};

/**
 * Every way one number may stand in the database: 01…, 8801…, +8801… and with dashes or spaces
 * where people put them (018 1253 2486, 01812-532486, 01812 532 486…). Found through the index, where a pattern would read every order.
 */
export function phoneVariants(raw: unknown): string[] {
    const p = localPhone(raw);
    if (!/^01\d{9}$/.test(p)) return p ? [...new Set([p, String(raw).trim()])] : [];
    const cut = (...at: number[]) => at.map((n, i) => p.slice(i ? at[i - 1] : 0, n)).concat(p.slice(at[at.length - 1]));
    const forms = [p, ...[' ', '-'].flatMap((s) => [cut(5), cut(3), cut(3, 7), cut(5, 8)].map((parts) => parts.join(s)))];
    return forms.flatMap((f) => [f, `${f} `, `88${f}`, `+88${f}`, `+88 ${f}`, `+88-${f}`, `+880 ${f.slice(1)}`, `+880-${f.slice(1)}`]);
}
