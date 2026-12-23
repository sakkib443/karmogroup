"use client";

import React, { useState } from 'react';
import { LuShieldAlert, LuShieldCheck, LuShieldX, LuPhone, LuRefreshCw } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { useRecheckOrderRiskMutation, type IOrderRisk } from '@/redux/api/fraudApi';
import { Btn, cx, fmtDateTime } from '@/components/admin/ui';
import { can, ROLE_LABEL } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';
import { FakeOrderModal, RISK_TITLE, RiskReasons, needsCheck, showsFakeCard, useVerdict, type FakeTarget } from './orderRisk';

/**
 * The order page's fake-order card: how risky, why, and the answer after calling the
 * customer. Nothing on a clean order (Order Actions still has "Mark as fake order").
 * The agency only sees the warning, to ask the right things on the call; the rest judge it.
 */
export default function FakeOrderCard({ order }: { order: FakeTarget & { risk?: IOrderRisk } }) {
    const { role } = useViewRole();
    const [fakeOpen, setFakeOpen] = useState(false);
    const [recheck, { isLoading: checking }] = useRecheckOrderRiskMutation();
    const { judge, isLoading: saving } = useVerdict();
    const risk = order.risk;
    const verdict = risk?.verdict || '';
    if (!risk || role === 'factory' || !showsFakeCard(order)) return null;

    const mayJudge = can(role, 'fraud');
    const phone = order.shippingAddress?.phone;
    const look = verdict === 'genuine'
        ? { box: 'border-emerald-200 bg-emerald-50', icon: 'text-emerald-600', title: 'text-emerald-900', text: 'text-emerald-900/80', Icon: LuShieldCheck }
        : verdict === 'fake' || risk.level === 'high'
            ? { box: 'border-red-200 bg-red-50', icon: 'text-red-600', title: 'text-red-900', text: 'text-red-900/80', Icon: verdict === 'fake' ? LuShieldX : LuShieldAlert }
            : { box: 'border-amber-200 bg-amber-50', icon: 'text-amber-600', title: 'text-amber-900', text: 'text-amber-900/80', Icon: LuShieldAlert };
    const title = verdict === 'fake' ? 'Fake order' : verdict === 'genuine' ? 'Genuine order' : `May be a fake order: ${RISK_TITLE[risk.level].toLowerCase()}`;

    const again = async () => {
        try {
            await recheck(order._id).unwrap();
            toast.success('Checked again');
        } catch (e) {
            toast.error((e as { data?: { message?: string } })?.data?.message || 'Could not check the order');
        }
    };

    return (
        <section aria-label="Fake-order check" className={cx('rounded-md border p-4', look.box)}>
            <div className="flex items-start gap-3">
                <look.Icon size={20} className={cx('mt-0.5 shrink-0', look.icon)} />
                <div className="min-w-0 flex-1">
                    <p className={cx('text-sm font-semibold', look.title)}>{title}</p>
                    {verdict && (
                        <p className={cx('mt-0.5 break-words text-xs', look.text)}>
                            {risk.verdictBy?.name ? `By ${risk.verdictBy.name}${risk.verdictBy.role ? ` (${ROLE_LABEL[risk.verdictBy.role] || risk.verdictBy.role})` : ''}` : 'Judged'}
                            {risk.verdictAt ? ` · ${fmtDateTime(risk.verdictAt)}` : ''}
                            {risk.verdictNote ? ` — ${risk.verdictNote}` : ''}
                        </p>
                    )}
                    <RiskReasons risk={risk} className={cx('mt-1.5', look.text)} />
                    {needsCheck(order) && <p className={cx('mt-2 text-xs', look.text)}>Call the customer, then say what you found.</p>}
                    {(order.client?.ip || risk.checkedAt) && (
                        <p className="mt-1.5 break-words text-[11px] text-gray-500">
                            {[order.client?.ip && `IP ${order.client.ip}`, risk.checkedAt && `checked ${fmtDateTime(risk.checkedAt)}`].filter(Boolean).join(' · ')}
                        </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                        {phone && !verdict && (
                            <a href={`tel:${phone}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-gray-900 px-4 text-sm font-semibold text-white hover:bg-gray-700">
                                <LuPhone size={14} /> Call {phone}
                            </a>
                        )}
                        {mayJudge && <>
                            {verdict !== 'genuine' && (
                                <Btn icon={<LuShieldCheck size={15} className="text-emerald-600" />} disabled={saving} onClick={() => judge(order, 'genuine')}>Genuine</Btn>
                            )}
                            {verdict !== 'fake' && (
                                <Btn icon={<LuShieldX size={15} className="text-red-600" />} disabled={saving} onClick={() => setFakeOpen(true)}>Fake order</Btn>
                            )}
                            {verdict
                                ? <Btn variant="ghost" disabled={saving} onClick={() => judge(order, '')}>Remove answer</Btn>
                                : <Btn variant="ghost" icon={<LuRefreshCw size={14} className={checking ? 'animate-spin' : ''} />} disabled={checking} onClick={again}>Check again</Btn>}
                        </>}
                    </div>
                    {verdict === 'genuine' && order.status === 'cancelled' && mayJudge && (
                        <p className={cx('mt-2 text-xs', look.text)}>The order is still cancelled. To go on with it, change its status under Order Actions.</p>
                    )}
                </div>
            </div>
            {fakeOpen && <FakeOrderModal order={order} onClose={() => setFakeOpen(false)} />}
        </section>
    );
}
