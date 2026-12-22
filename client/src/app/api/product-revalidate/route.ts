import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { API_URL } from '@/config/api';
import { PRODUCT_CONTENT_TAG } from '@/components/karmo/product/productOverridesServer';

/**
 * Called by Admin → Products → edit right after Save or Reset, so the product page, the
 * category cards and the checkout price (/api/catalogue-quote) show the change at once instead
 * of within the minute. Only signed-in super admins / admins.
 */
export async function POST(req: Request) {
    const auth = req.headers.get('authorization') || '';
    if (!auth.startsWith('Bearer ') || !API_URL) return NextResponse.json({ ok: false }, { status: 401 });

    const me = await fetch(`${API_URL}/users/me`, { headers: { authorization: auth }, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    const role = me?.data?.role;
    if (role !== 'superadmin' && role !== 'admin') return NextResponse.json({ ok: false }, { status: 403 });

    // expire: 0 — the very next visit (and the next checkout) gets the new content.
    revalidateTag(PRODUCT_CONTENT_TAG, { expire: 0 });
    return NextResponse.json({ ok: true });
}
