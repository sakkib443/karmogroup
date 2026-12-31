/**
 * What is inside a combo (owner, 31 Dec 2026): the order copy text and the orders Excel list each
 * piece of a combo on its own line, with its size and how many, under the combo's own name.
 *
 * KEEP IN STEP with backend/src/app/utils/comboContents.ts (the same list, for the orders Excel).
 *
 * A foam combo's sit and back sizes come from the order line itself ("Sit 22″ × 22″ × 4″ × 5 +
 * Back 22″ × 18″ × 3″ × 5"); the five free cushions are 16″ × 16″. Pillow combos are fixed sets.
 */
export type ComboPart = { name: string; size: string; qty: number };

const PILLOW_COMBOS: Record<string, ComboPart[]> = {
    'plush-pillow-combo-offer': [
        { name: 'Plush Head Pillow', size: '18" x 26"', qty: 2 },
        { name: 'RelaxTime Side Pillow', size: '38" x 32"', qty: 1 },
    ],
    'plush-pillow-combo-offer-2060': [{ name: 'Plush Head Pillow', size: '18" x 26"', qty: 2 }],
    'relaxtime-pillow-combo-offer': [
        { name: 'RelaxTime Head Pillow', size: '', qty: 2 },
        { name: 'RelaxTime Side Pillow', size: '38" x 32"', qty: 1 },
    ],
    'relaxtime-pillow-combo-offer-999': [{ name: 'RelaxTime Head Pillow', size: '', qty: 2 }],
    '2-relaxtime-cushion-offer': [{ name: 'RelaxTime Cushion', size: '', qty: 2 }],
    '4-relaxtime-cushion-offer': [{ name: 'RelaxTime Cushion', size: '', qty: 4 }],
    '6-relaxtime-cushion-offer': [{ name: 'RelaxTime Cushion', size: '', qty: 6 }],
};

const inch = (s: string) => s.replace(/[″”]/g, '"').replace(/\s*×\s*/g, ' x ').trim();

/** "Sit 22″ × 22″ × 4″ × 5 + Back 22″ × 18″ × 3″ × 5" → the sit and back pieces. */
function foamParts(size: string): ComboPart[] {
    const out: ComboPart[] = [];
    const rx = /(Sit|Back)\s+([\d.″"\s×x]+?)\s*×\s*(\d+)(?=\s*(?:\+|$|·))/gi;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(size))) out.push({ name: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), size: inch(m[2]), qty: Number(m[3]) });
    return out;
}

/** The pieces of a combo line, or null when the line is one thing. */
export function comboContents(item: { slug?: string; name?: string; size?: string }): ComboPart[] | null {
    const slug = String(item.slug || '');
    if (PILLOW_COMBOS[slug]) return PILLOW_COMBOS[slug];
    const name = String(item.name || '');
    if (/combo/i.test(name) && /foam/i.test(name)) {
        const parts = foamParts(String(item.size || ''));
        if (parts.length) return [...parts, { name: 'Free Cushion', size: '16" x 16"', qty: 5 }];
    }
    return null;
}

/** Physical pieces one line sends: a combo counts its pieces. */
export const physicalUnits = (item: { slug?: string; name?: string; size?: string; quantity?: number }) => {
    const parts = comboContents(item);
    const q = Number(item.quantity) || 0;
    return parts ? parts.reduce((n, p) => n + p.qty, 0) * q : q;
};
