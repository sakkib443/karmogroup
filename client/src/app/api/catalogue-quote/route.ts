import { NextResponse } from 'next/server';
import { getMattressProductDetail } from '@/components/karmo/product/productDetailData';
import { getFoamProductDetail } from '@/components/karmo/product/foamProductDetailData';
import { getPillowProductDetail, pillowWeightKg, quotePillowUnit } from '@/components/karmo/product/pillow/pillowDetailData';
import { COMFORTER_WEIGHT_KG, getComforterProductDetail, quoteComforterUnit } from '@/components/karmo/product/comforter/comforterDetailData';
import { COMBO_LABEL, FOAM_PIECES, FOAM_SET_PARTS, foamWeightKg, isFoamSet, quoteFoamPart, quoteFoamPiece, quoteFoamSetUnit, quoteFoamUnit, quoteMattressUnit } from '@/components/karmo/product/catalogueQuote';

/**
 * The price of Karmo catalogue lines (mattress, foam), asked by the order server at
 * checkout. It runs the very function the product page shows the price with, so the
 * server never keeps a second copy of the price lists. Public and read-only: it only
 * says what the website already shows anyone.
 *
 * POST { lines: [{ slug, division, dims?: { width, length, height }, size?, option? }] }
 *   → { lines: [{ ok, unit, mrp, name, division, weightKg, mattress? }] }   (same order)
 *
 * weightKg is one unit's shipping weight; a mattress goes at a flat rate instead.
 */
export const dynamic = 'force-dynamic';

type Dims = { width?: unknown; length?: unknown; height?: unknown };
type Line = { slug?: unknown; division?: unknown; dims?: Dims; size?: unknown; option?: unknown };

const NOT_FOUND = { ok: false, unit: 0, mrp: 0, name: '', division: '' };

/** "60 × 80 × 8 inch" from a cart line saved before lines carried dims. */
function dimsFromLabel(size: unknown, order: 'wlh' | 'lwh'): Dims | null {
    const m = String(size || '').match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*inch/i);
    if (!m) return null;
    const [a, b, h] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return order === 'wlh' ? { width: a, length: b, height: h } : { length: a, width: b, height: h };
}

function quoteLine(line: Line) {
    const slug = String(line?.slug || '');
    const division = String(line?.division || '').toLowerCase();
    const sized = (order: 'wlh' | 'lwh') => {
        const d = line.dims && typeof line.dims === 'object' ? line.dims : dimsFromLabel(line.size, order);
        return { width: Number(d?.width) || 0, length: Number(d?.length) || 0, height: Number(d?.height) || 0 };
    };

    if (!division || division === 'mattress') {
        const product = getMattressProductDetail(slug);
        if (product) {
            const q = quoteMattressUnit(product, sized('wlh'));
            return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name: product.name, division: product.division, mattress: true };
        }
    }
    if (!division || division === 'hometex' || division === 'fiber_pillow' || division === 'pillow' || division === 'comforter') {
        const pillow = getPillowProductDetail(slug);
        if (pillow && division !== 'comforter') {
            const q = quotePillowUnit(pillow);
            return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: pillowWeightKg(pillow) };
        }
        if (!division || division === 'hometex' || division === 'comforter') {
            const comforter = getComforterProductDetail(slug);
            if (comforter) {
                const q = quoteComforterUnit(comforter);
                return { ok: q.ok, unit: q.total, mrp: q.base, name: q.name, division: q.division, weightKg: COMFORTER_WEIGHT_KG };
            }
        }
    }
    if (!division || division === 'foam') {
        const product = getFoamProductDetail(slug);
        if (product) {
            const option = String(line.option || '');
            const piece = Object.hasOwn(FOAM_PIECES, option);
            const part = piece || Object.hasOwn(FOAM_SET_PARTS, option) ? option : '';
            const dims = sized('lwh');
            // Every foam is cut to size now (isFoamSet() is always false); the set branch stays for when one returns.
            const q = piece ? quoteFoamPiece(product, part) : part ? quoteFoamPart(product, part) : isFoamSet() ? quoteFoamSetUnit(product) : quoteFoamUnit(product, dims);
            const weightKg = foamWeightKg(product, part ? { option: part } : dims);
            // One page sells the plain set and the combo with free cushions: the order must say which.
            const combo = !part && String(line.size || '').startsWith(COMBO_LABEL);
            const name = product.offers?.[combo ? 'combo' : 'set'].title || product.name;
            return { ok: !!q.ok, unit: q.total || 0, mrp: q.base || q.total || 0, name, division: product.division, weightKg };
        }
    }
    return NOT_FOUND;
}

export async function POST(req: Request) {
    const body = await req.json().catch(() => null);
    const lines: Line[] | null = Array.isArray(body?.lines) ? body.lines : null;
    if (!lines || lines.length > 100) {
        return NextResponse.json({ message: 'Send up to 100 lines' }, { status: 400 });
    }
    return NextResponse.json({ lines: lines.map(quoteLine) });
}
