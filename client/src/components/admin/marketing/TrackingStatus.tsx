/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * The state of ad tracking at a glance, at the top of every Ad tracking page: for Facebook,
 * TikTok and Google, whether the browser tag (its ID) and our server's sending (its key and
 * switch) are on. Read from what is saved; nothing secret comes back from the server.
 */
import type { ReactNode } from 'react';
import Link from 'next/link';
import { LuCircleCheck, LuCircleAlert, LuCircle, LuMonitor, LuServer, LuRadar, LuActivity, LuChartLine } from 'react-icons/lu';
import { SURFACE, LIFT } from '@/components/admin/dashboards/OrdersOverview';
import { useGetSiteContentQuery } from '@/redux/api/siteContentApi';
import { useGetTrackingSettingsQuery, type TrackingPlatform } from '@/redux/api/trackingApi';
import { cx } from '@/components/admin/ui';

const PLATFORMS: { key: TrackingPlatform; name: string; idKey: string; page: string; icon: ReactNode; colors: [string, string] }[] = [
    { key: 'meta', name: 'Facebook & Instagram', idKey: 'metaPixelId', page: '/dashboard/admin/marketing/pixels', icon: <LuRadar size={18} />, colors: ['#3b82f6', '#1d4ed8'] },
    { key: 'tiktok', name: 'TikTok', idKey: 'tiktokPixelId', page: '/dashboard/admin/marketing/pixels', icon: <LuActivity size={18} />, colors: ['#374151', '#111827'] },
    { key: 'ga4', name: 'Google Analytics', idKey: 'ga4Id', page: '/dashboard/admin/marketing/analytics', icon: <LuChartLine size={18} />, colors: ['#fbb034', '#ea7c0c'] },
];

type State = 'on' | 'half' | 'off';

/** How many of the six parts (3 platforms × browser and server) are on. */
export function useTrackingStatus() {
    const site = useGetSiteContentQuery(undefined);
    const keys = useGetTrackingSettingsQuery();
    const ids: Record<string, string> = (site.data as any)?.data?.marketing || {};
    const rows = PLATFORMS.map((p) => {
        const id = String(ids[p.idKey] || '');
        const s = keys.data?.data?.[p.key];
        const browser: State = id ? 'on' : 'off';
        const server: State = s?.enabled && id ? 'on' : s?.keySet || s?.enabled ? 'half' : 'off';
        return { ...p, id, browser, server, testCode: s?.testEventCode || '' };
    });
    return { rows, loading: site.isLoading || keys.isLoading, error: site.isError || keys.isError };
}

const ICON = {
    on: <LuCircleCheck className="text-emerald-600" size={16} />,
    half: <LuCircleAlert className="text-amber-500" size={16} />,
    off: <LuCircle className="text-gray-300" size={16} />,
};

export default function TrackingStatus({ className }: { className?: string }) {
    const { rows, loading, error } = useTrackingStatus();
    if (error) return null;
    return (
        <div className={cx('grid gap-3 md:grid-cols-3', className)}>
            {rows.map((r) => {
                const all = r.browser === 'on' && r.server === 'on';
                return (
                    <Link
                        key={r.key}
                        href={r.page}
                        className={cx('group block p-4', SURFACE, LIFT)}
                    >
                        <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white"
                                style={{ background: `linear-gradient(135deg, ${r.colors[0]}, ${r.colors[1]})` }}>{r.icon}</span>
                            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">{r.name}</p>
                            <span className={cx(
                                'rounded px-2 py-0.5 text-[11px] font-semibold',
                                loading ? 'bg-gray-100 text-gray-400' : all ? 'bg-emerald-50 text-emerald-700' : r.browser === 'on' || r.server !== 'off' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-500',
                            )}>
                                {loading ? '…' : all ? 'Fully on' : r.browser === 'on' || r.server !== 'off' ? 'Partly on' : 'Not set up'}
                            </span>
                        </div>
                        <ul className="mt-3.5 space-y-1.5 border-t border-gray-900/[0.06] pt-3 text-[13px]">
                            <li className="flex items-center gap-2 text-gray-600">
                                {ICON[r.browser]} <LuMonitor size={14} className="text-gray-400" />
                                Browser tag
                                <span className="ml-auto font-mono text-xs text-gray-500">{loading ? '…' : r.id || 'no ID'}</span>
                            </li>
                            <li className="flex items-center gap-2 text-gray-600">
                                {ICON[r.server]} <LuServer size={14} className="text-gray-400" />
                                Server sending
                                <span className="ml-auto text-xs text-gray-500">
                                    {loading ? '…' : r.server === 'on' ? 'On' : r.server === 'half' ? (r.id ? 'Key saved · switched off' : 'Needs the ID') : 'No key'}
                                </span>
                            </li>
                            {r.testCode && (
                                <li className="flex items-center gap-2 text-amber-700">
                                    {ICON.half} Test code set: remove it after testing
                                </li>
                            )}
                        </ul>
                    </Link>
                );
            })}
        </div>
    );
}
