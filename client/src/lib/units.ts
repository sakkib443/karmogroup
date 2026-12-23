/** What a product can be sold by. A product stores the `value`. */
export const UNITS = [
    { value: 'piece', name: 'Piece', short: 'PCS' },
    { value: 'set', name: 'Set', short: 'SET' },
    { value: 'pair', name: 'Pair', short: 'PAIR' },
    { value: 'kilogram', name: 'Kilogram', short: 'KG' },
    { value: 'gram', name: 'Gram', short: 'G' },
    { value: 'litre', name: 'Litre', short: 'L' },
    { value: 'metre', name: 'Metre', short: 'M' },
    { value: 'foot', name: 'Foot', short: 'FT' },
    { value: 'yard', name: 'Yard', short: 'YD' },
    { value: 'sheet', name: 'Sheet', short: 'SHEET' },
    { value: 'roll', name: 'Roll', short: 'ROLL' },
    { value: 'box', name: 'Box', short: 'BOX' },
    { value: 'pack', name: 'Pack', short: 'PACK' },
] as const;

const find = (unit?: string) => {
    const u = String(unit || 'piece').trim().toLowerCase();
    return UNITS.find((x) => x.value === u || x.short.toLowerCase() === u);
};

export const unitShort = (unit?: string) => find(unit)?.short || String(unit).toUpperCase();

/** The choices, with a product's own unit kept as it was saved even when it is not one of ours. */
export const unitOptions = (current?: string) => {
    const cur = String(current || '').trim();
    const mine = cur ? find(cur) : undefined;
    const list = UNITS.map((u) => ({ value: mine === u ? cur : (u.value as string), label: `${u.name} (${u.short})` }));
    return cur && !mine ? [{ value: cur, label: cur }, ...list] : list;
};
