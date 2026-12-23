"use client";

/**
 * The Tracking report's "Orders by source": a filter of every channel the period's website
 * orders came from (Facebook, Instagram, Messenger, WhatsApp, YouTube, TikTok, Google, other
 * sites, direct), Ads or Free, and the rows by campaign. Sorted on the server in
 * backend tracking.channel.ts.
 */
import { useMemo, useState } from 'react';
import { taka, cx } from '@/components/admin/ui';
import { Panel, Toggle } from '@/components/admin/dashboards/OrdersOverview';
import type { TrackingOverview } from '@/redux/api/trackingApi';

/** Each channel's own colour (the brand's, softened where two would look alike). */
export const CHANNEL_COLOR: Record<string, string> = {
    Facebook: '#1877f2', Instagram: '#d62976', Messenger: '#0084ff', WhatsApp: '#25d366', YouTube: '#ff0000',
    TikTok: '#111827', Google: '#ea7c0c', Bing: '#008373', 'X (Twitter)': '#374151', LinkedIn: '#0a66c2',
    Pinterest: '#bd081c', Telegram: '#229ed9', Email: '#6d3fe0', SMS: '#64748b', 'Other website': '#94a3b8', Direct: '#56657a',
};
const NOTE: Record<string, string> = {
    Direct: 'Typed the address, a bookmark, or a link from WhatsApp, SMS or another app that tells no source.',
    'Other website': 'A site that is not one of the channels above.',
};
const n = (v: number) => Number(v || 0).toLocaleString('en-IN');
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const TH = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500';
const TD = 'px-4 py-3 text-sm text-gray-700';

type Kind = 'all' | 'paid' | 'free';

export default function OrdersBySource({ r }: { r: TrackingOverview }) {
    const [picked, setChannel] = useState<string>('all');
    const [kind, setKind] = useState<Kind>('all');
    const channels = useMemo(() => r.channels || [], [r.channels]);
    // A channel the new period does not have falls back to All.
    const channel = picked === 'all' || channels.some((c) => c.channel === picked) ? picked : 'all';
    const total = channels.reduce((s, c) => s + c.orders, 0);
    const rows = (r.byAd || []).filter((a) => (channel === 'all' || a.channel === channel) && (kind === 'all' || (kind === 'paid') === a.paid));

    const chip = (key: string, label: string, count: number, color?: string) => (
        <button key={key} type="button" onClick={() => setChannel(key)} aria-pressed={channel === key}
            className={cx('inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition',
                channel === key ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300')}>
            {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
            {label}<span className={channel === key ? 'text-white/70' : 'text-gray-400'}>{n(count)}</span>
        </button>
    );

    return (
        <Panel title="Orders by source" description="Website orders by where the customer came from: the ad's or link's tags, the app, or the site that sent them."
            actions={<Toggle value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'paid', label: 'Ads' }, { value: 'free', label: 'Free' }]} />}>
            {channels.length > 0 && (
                <>
                    {/* The share of each channel, one bar */}
                    <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-gray-100">
                        {channels.map((c) => (
                            <span key={c.channel} title={`${c.channel}: ${n(c.orders)}`} style={{ width: `${pct(c.orders, total)}%`, background: CHANNEL_COLOR[c.channel] || '#94a3b8' }} />
                        ))}
                    </div>
                    <div className="mb-4 flex flex-wrap gap-1.5">
                        {chip('all', 'All', total)}
                        {channels.map((c) => chip(c.channel, c.channel, c.orders, CHANNEL_COLOR[c.channel]))}
                    </div>
                </>
            )}
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
                <table className="w-full min-w-[520px]">
                    <thead className="border-y border-gray-100 bg-gray-50/60"><tr><th className={TH}>Source / campaign</th><th className={TH}>Orders</th><th className={TH}>Confirmed</th><th className={TH}>Delivered</th></tr></thead>
                    <tbody>
                        {rows.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-gray-400">{total ? 'No orders for this filter.' : 'No website orders in this period.'}</td></tr>}
                        {rows.map((a) => (
                            <tr key={`${a.channel}|${a.paid}|${a.campaign}|${a.source}`} className="border-b border-gray-100 last:border-0">
                                <td className={TD}>
                                    <div className="flex items-center gap-2 font-medium text-gray-900">
                                        <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: CHANNEL_COLOR[a.channel] || '#94a3b8' }} />
                                        {a.channel}{a.source && <span className="font-normal text-gray-500">· {a.source}</span>}
                                        <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-semibold', a.paid ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-500')}>{a.paid ? 'Ad' : 'Free'}</span>
                                    </div>
                                    {a.campaign && <div className="mt-0.5 pl-[18px] text-xs text-gray-500">{a.campaign}</div>}
                                </td>
                                <td className={cx(TD, 'tabular-nums')}>{n(a.orders)}</td>
                                <td className={cx(TD, 'tabular-nums')}>{n(a.confirmed)} <span className="text-xs text-gray-400">{pct(a.confirmed, a.orders)}%</span></td>
                                <td className={cx(TD, 'tabular-nums')}>{n(a.delivered)} <span className="text-xs text-gray-400">{taka(a.deliveredValue)}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {channel !== 'all' && NOTE[channel] && <p className="mt-3 text-xs text-gray-400">{NOTE[channel]}</p>}
            <p className="mt-3 text-[11px] leading-snug text-gray-400">Ad = the link was tagged as paid (utm_medium cpc, paid…) or had a Google or TikTok ad click ID. To tell every ad apart, add UTM tags to each ad&apos;s link; the Setup guide shows how.</p>
        </Panel>
    );
}
