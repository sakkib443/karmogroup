import { SiteContent } from '../siteContent/siteContent.model';
import TrackingService from './tracking.service';
import { META_GRAPH, post, safeError } from './tracking.send';
import { noteHealth, type Platform } from './tracking.log';

/**
 * The admin's "Test connection": checks the saved ID and key with each platform without
 * adding a sale or a visit to its reports.
 *  - Meta: reads the pixel with the token (a wrong or expired token, or a token without
 *    access to that pixel, is refused). With a test event code, also sends one test event,
 *    which shows only under Events Manager → Test events.
 *  - GA4: Google's validation address checks the Measurement ID and the event shape. It
 *    cannot check the API secret: the first real order on the Tracking report shows that.
 *  - TikTok: sends one test event with the test event code (TikTok has no other check), so a
 *    test code is needed; it shows only under Events Manager → Test events.
 * Works with a saved key while the switch is still off, so it can be checked first.
 */
export interface CheckResult { ok: boolean; message: string; detail?: string }

const TIMEOUT_MS = 8000;

async function ids() {
    const site: any = await SiteContent.findOne({ _key: 'main' }).select('marketing').lean();
    const m = site?.marketing || {};
    return { meta: m.metaPixelId as string | undefined, ga4: m.ga4Id as string | undefined, tiktok: m.tiktokPixelId as string | undefined };
}

async function checkMeta(pixelId: string, token: string, testCode: string): Promise<CheckResult> {
    try {
        const res = await fetch(`https://graph.facebook.com/${META_GRAPH}/${encodeURIComponent(pixelId)}?fields=id,name`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const j: any = await res.json().catch(() => ({}));
        if (!res.ok) {
            const code = j?.error?.code;
            const why = code === 190 ? 'The token is wrong or has expired. Make a new one in Events Manager.'
                : code === 100 || code === 803 ? 'This Pixel ID was not found, or the token has no access to it.'
                : code === 10 || code === 200 ? 'The token has no permission for this pixel.'
                : 'Meta refused the check.';
            return { ok: false, message: why, detail: safeError(`${res.status}: ${j?.error?.message || ''}`) };
        }
        let extra = '';
        if (testCode) {
            const t = Math.floor(Date.now() / 1000);
            const r = await post(`https://graph.facebook.com/${META_GRAPH}/${encodeURIComponent(pixelId)}/events`, {
                data: [{ event_name: 'PageView', event_time: t, event_id: `check_${t}`, action_source: 'website', user_data: { client_user_agent: 'Karmo connection test' } }],
                test_event_code: testCode,
                access_token: token,
            });
            extra = r.ok ? ' A test event was sent: look under Events Manager → Test events.' : ' The test event was refused, though.';
        }
        return { ok: true, message: `Connected to pixel "${j?.name || pixelId}".${extra}` };
    } catch (e: any) {
        return { ok: false, message: 'Could not reach Meta.', detail: e?.name === 'TimeoutError' ? 'timed out' : safeError(String(e?.message || e)) };
    }
}

async function checkGa4(measurementId: string, apiSecret: string): Promise<CheckResult> {
    const url = `https://www.google-analytics.com/debug/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
    const r = await post(url, { client_id: '123456789.987654321', events: [{ name: 'purchase', params: { transaction_id: 'CHECK-1', currency: 'BDT', value: 1, engagement_time_msec: 1 } }] });
    if (!r.ok) return { ok: false, message: 'Could not reach Google Analytics.', detail: safeError(`${r.status || 'network'}: ${r.text}`) };
    let msgs: any[] = [];
    try { msgs = JSON.parse(r.text)?.validationMessages || []; } catch { /* none */ }
    if (msgs.length) return { ok: false, message: 'Google found a problem with what we send.', detail: safeError(msgs.map((m) => m.description).join(' · ')) };
    return { ok: true, message: 'The Measurement ID is right and our events pass Google\'s check. Google does not check the API secret here: after the first confirmed order, see it in GA4 → Realtime.' };
}

async function checkTiktok(pixelId: string, token: string, testCode: string): Promise<CheckResult> {
    if (!testCode) return { ok: false, message: 'Add a test event code first (TikTok Events Manager → Test events), save, then test.' };
    const t = Math.floor(Date.now() / 1000);
    const r = await post('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
        event_source: 'web', event_source_id: pixelId, test_event_code: testCode,
        data: [{ event: 'ViewContent', event_time: t, event_id: `check_${t}`, user: { user_agent: 'Karmo connection test' }, properties: { currency: 'BDT', value: 0 } }],
    }, { 'Access-Token': token });
    let j: any = {};
    try { j = JSON.parse(r.text); } catch { /* below */ }
    if (r.ok && j?.code === 0) return { ok: true, message: 'Connected. A test event was sent: look under TikTok Events Manager → Test events.' };
    const why = j?.code === 40001 || j?.code === 40100 || j?.code === 40105 ? 'The token is wrong or has expired.'
        : j?.code === 40002 ? 'The Pixel ID or the test event code is not right.' : 'TikTok refused the check.';
    return { ok: false, message: why, detail: safeError(`${j?.code ?? r.status}: ${j?.message || r.text}`) };
}

export async function checkConnection(platform: Platform): Promise<CheckResult> {
    const [secrets, id] = await Promise.all([TrackingService.secrets(true), ids()]);
    const name = { meta: 'Meta Pixel ID', ga4: 'GA4 Measurement ID', tiktok: 'TikTok Pixel ID' }[platform];
    if (!id[platform]) return { ok: false, message: `Save the ${name} under Digital marketing first.` };
    let r: CheckResult;
    if (platform === 'meta') {
        if (!secrets.meta) return { ok: false, message: 'Save the Conversions API token first.' };
        r = await checkMeta(id.meta!, secrets.meta.token, secrets.meta.testEventCode);
    } else if (platform === 'ga4') {
        if (!secrets.ga4) return { ok: false, message: 'Save the API secret first.' };
        r = await checkGa4(id.ga4!, secrets.ga4.apiSecret);
    } else {
        if (!secrets.tiktok) return { ok: false, message: 'Save the Events API token first.' };
        // Nothing was asked of TikTok yet: not a failure of the key.
        if (!secrets.tiktok.testEventCode) return checkTiktok(id.tiktok!, secrets.tiktok.token, '');
        r = await checkTiktok(id.tiktok!, secrets.tiktok.token, secrets.tiktok.testEventCode);
    }
    // A passing check clears an old failure alert; a refused key raises it at once.
    await noteHealth(platform, r.ok ? { status: 'sent' } : { status: 'failed', error: `${r.message} ${r.detail || ''}`.trim() }, !r.ok && /expired|wrong/.test(r.message)).catch(() => undefined);
    return r;
}
