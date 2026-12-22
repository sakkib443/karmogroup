import { NextResponse } from 'next/server';
import { quoteCatalogueLine } from '@/components/karmo/product/catalogueQuoteLine';
import { getProductOverrides } from '@/components/karmo/product/productOverridesServer';

/**
 * The price of Karmo catalogue lines (mattress, foam, pillow, comforter), asked by the order
 * server at checkout. It runs the very function the product page shows the price with — with
 * the same admin edits (Admin → Products) laid over the code's data — so the server never keeps
 * a second copy of the price lists. Public and read-only: it only says what the website already
 * shows anyone.
 *
 * POST { lines: [{ slug, division, dims?: { width, length, height }, size?, option? }] }
 *   → { lines: [{ ok, unit, mrp, name, division, weightKg, mattress? }] }   (same order)
 *
 * weightKg is one unit's shipping weight; a mattress goes at a flat rate instead.
 */
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
    const body = await req.json().catch(() => null);
    const lines: unknown[] | null = Array.isArray(body?.lines) ? body.lines : null;
    if (!lines || lines.length > 100) {
        return NextResponse.json({ message: 'Send up to 100 lines' }, { status: 400 });
    }
    const overrides = await getProductOverrides();
    return NextResponse.json({ lines: lines.map((line) => quoteCatalogueLine((line || {}) as never, overrides)) });
}
