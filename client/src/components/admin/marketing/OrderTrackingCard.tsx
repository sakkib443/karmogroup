/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * On an order's page (super admin): where the customer came from (ad, campaign) and what
 * our server told Facebook, Google and TikTok about this order, with a Send again button
 * for anything that failed. Each event keeps its ID, so sending again never counts twice.
 */
import toast from 'react-hot-toast';
import { FiTarget } from 'react-icons/fi';
import { Badge, fmtDateTime, type Tone } from '@/components/admin/ui';
import { useGetOrderTrackingQuery, useResendOrderTrackingMutation, type TrackingSent } from '@/redux/api/trackingApi';

const ROWS = [
    { key: 'meta', label: 'Facebook · Purchase' },
    { key: 'ga4', label: 'Google · purchase' },
    { key: 'tiktok', label: 'TikTok · Purchase' },
    { key: 'metaDelivered', label: 'Facebook · Delivered' },
    { key: 'ga4Delivered', label: 'Google · Delivered' },
    { key: 'ga4Refund', label: 'Google · Refund' },
] as const;
const TONE: Record<TrackingSent['status'], Tone> = { sent: 'green', failed: 'red', skipped: 'gray' };

export default function OrderTrackingCard({ order }: { order: any }) {
    const id = String(order?._id || '');
    const { data, isLoading, isError } = useGetOrderTrackingQuery(id, { skip: !id });
    const [resend, { isLoading: sending }] = useResendOrderTrackingMutation();
    const t = data?.data?.tracking;
    const sent = t?.sent || {};
    const rows = ROWS.filter((r) => sent[r.key]);
    const anyFailed = rows.some((r) => sent[r.key]?.status === 'failed');
    const notWebsite = order?.source === 'manual' || order?.vendor;

    const ad = t && (t.utmSource
        ? [t.utmSource, t.utmMedium, t.utmCampaign].filter(Boolean).join(' / ')
        : t.fbclid || t.fbc ? 'Facebook ad (click)' : t.gclid ? 'Google ad (click)' : t.ttclid ? 'TikTok ad (click)' : '');

    const onResend = async () => {
        try {
            await resend(id).unwrap();
            toast.success('Sent again');
        } catch (err: any) {
            toast.error(err?.data?.message || 'Could not send');
        }
    };

    return (
        <div className="bg-white rounded-md border border-gray-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-100 text-gray-800">
                <FiTarget className="text-[var(--color-primary)]" size={20} />
                <h2 className="font-semibold">Ad tracking</h2>
            </div>
            <div className="px-6 py-4 space-y-3 text-sm">
                {isLoading && <p className="text-gray-500">Loading…</p>}
                {isError && <p className="text-red-600">Could not load.</p>}
                {data && (
                    <>
                        <div>
                            <p className="text-xs text-gray-500">Came from</p>
                            <p className="font-medium text-gray-900">{ad || 'No ad (direct, search or other)'}</p>
                            {t?.landingPath && <p className="text-xs text-gray-500">First page: {t.landingPath}</p>}
                        </div>
                        {notWebsite ? (
                            <p className="text-gray-500">Not a website order: it is not sent to the ad platforms.</p>
                        ) : rows.length === 0 ? (
                            <p className="text-gray-500">Nothing sent yet. A cash order is sent when it is confirmed; nothing is sent while tracking is off.</p>
                        ) : (
                            <ul className="space-y-1.5">
                                {rows.map((r) => {
                                    const s = sent[r.key]!;
                                    return (
                                        <li key={r.key}>
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-gray-700">{r.label}</span>
                                                <Badge tone={TONE[s.status]}>{s.status === 'sent' ? 'Sent' : s.status === 'failed' ? 'Failed' : 'Skipped'}</Badge>
                                            </div>
                                            <p className="text-xs text-gray-400">{fmtDateTime(s.at)}{s.status === 'failed' && s.error ? ` · ${s.error}` : ''}</p>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {!notWebsite && (
                            <button
                                type="button"
                                onClick={onResend}
                                disabled={sending}
                                className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                {sending ? 'Sending…' : anyFailed ? 'Send again' : 'Send what is missing'}
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
