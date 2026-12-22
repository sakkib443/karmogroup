import { NextResponse, type NextRequest } from 'next/server';

/**
 * Ad cookies set again by our own server, so they last.
 *
 * Safari (every iPhone) and some other browsers delete cookies that page scripts set after
 * 7 days, or after 1 day when the visit came from an ad click. The Meta, TikTok and Google
 * tags set theirs that way (_fbp, _fbc, _ttp, _ga…), so a customer who clicked an ad on
 * Monday and orders the next week looks like a stranger to the ad platforms. A cookie our
 * own server sets on the shop's address is kept much longer, so this sends the same cookies
 * back from the server with a long life, unchanged, at most once a day per visitor.
 *
 * It also turns a Facebook ad click (?fbclid=…) into the _fbc cookie on the first page,
 * before any script runs, as Meta asks.
 *
 * Only the shop's pages pass through here: not the admin, files, images or the API.
 */

const KEEP_S = 390 * 24 * 3600;           // about 13 months, what the ad platforms use
const MARK = 'karmo_ck';                  // "refreshed today"
const NAMES = /^(_fbp|_fbc|_ttp|_ga|_ga_[A-Z0-9]{4,20}|_gcl_aw|_gcl_au)$/;
// `$`: GA4's current session cookie (GS2.1.s…$o1$g0…).
const SAFE = /^[A-Za-z0-9._$-]{6,600}$/;
const FBCLID = /^[A-Za-z0-9_-]{10,500}$/;

/** The registrable domain the tags use (.karmo.info), so we replace their cookie, not add a second one. */
function cookieDomain(host: string): string | undefined {
    const h = host.split(':')[0].toLowerCase();
    for (const d of ['karmo.info', 'karmogroup.com']) if (h === d || h.endsWith(`.${d}`)) return `.${d}`;
    return undefined;                     // localhost and others: this host only
}

/**
 * The cookies exactly as the browser sent them. Not req.cookies: that decodes %xx, and the
 * value must go back unchanged.
 */
function rawCookies(header: string): [string, string][] {
    return header.split(';').flatMap((part) => {
        const i = part.indexOf('=');
        if (i < 1) return [];
        return [[part.slice(0, i).trim(), part.slice(i + 1).trim()] as [string, string]];
    });
}

/** A Set-Cookie line written by hand, so the value is not re-encoded (`$` would become %24). */
function setCookie(res: NextResponse, name: string, value: string, maxAge: number, domain: string | undefined, secure: boolean) {
    res.headers.append('Set-Cookie', [
        `${name}=${value}`, 'Path=/', `Max-Age=${maxAge}`, 'SameSite=Lax',
        ...(domain ? [`Domain=${domain}`] : []), ...(secure ? ['Secure'] : []),
    ].join('; '));
}

export function proxy(req: NextRequest) {
    const fbclid = req.nextUrl.searchParams.get('fbclid');
    const refreshDue = !req.cookies.has(MARK);
    if (!refreshDue && !fbclid) return NextResponse.next();

    const res = NextResponse.next();
    const domain = cookieDomain(req.headers.get('host') || '');
    const secure = req.nextUrl.protocol === 'https:';
    const cookies = rawCookies(req.headers.get('cookie') || '');
    const oldFbc = cookies.find(([n]) => n === '_fbc')?.[1] || '';
    // A new ad click: the format Meta asks for, fb.1.<click time in ms>.<fbclid>.
    const newFbc = fbclid && FBCLID.test(fbclid) && !oldFbc.endsWith(`.${fbclid}`) ? `fb.1.${Date.now()}.${fbclid}` : '';

    if (refreshDue) {
        const done = new Set<string>();
        for (const [name, value] of cookies) {
            // Two copies of one name (another domain's): only the first, the one the tags read.
            if (done.has(name)) continue;
            done.add(name);
            if (name === '_fbc' && newFbc) continue;
            if (NAMES.test(name) && SAFE.test(value)) setCookie(res, name, value, KEEP_S, domain, secure);
        }
        setCookie(res, MARK, '1', 24 * 3600, domain, secure);
    }
    if (newFbc) setCookie(res, '_fbc', newFbc, KEEP_S, domain, secure);
    return res;
}

export const config = {
    // The shop's pages only: no API, Next.js files, images, the admin or login pages.
    matcher: ['/((?!api|_next|dashboard|auto-login|.*\\..*).*)'],
};
