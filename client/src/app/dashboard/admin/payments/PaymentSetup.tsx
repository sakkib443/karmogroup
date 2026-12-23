"use client";

import React from 'react';
import { LuCopy, LuCircleCheck, LuTriangleAlert } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { Badge, Card, type Tone } from '@/components/admin/ui';
import { can } from '@/components/admin/access';
import { useViewRole } from '@/components/admin/viewRole';
import { useGetPaymentConfigQuery, type IPaymentConfig } from '@/redux/api/paymentApi';

type Gateway = IPaymentConfig['gateways'][number];

const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success('Copied'); }
    catch { toast.error('Could not copy — select the text and copy it by hand'); }
};
/** successUrl → Success URL */
const words = (key: string) => {
    const s = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/\b(ipn|url)\b/g, (w) => w.toUpperCase());
    return s.charAt(0).toUpperCase() + s.slice(1);
};

function stateOf(g: Gateway, demoAllowed: boolean): { label: string; tone: Tone; text: string } {
    if (!g.configured) {
        return demoAllowed
            ? { label: 'Demo', tone: 'purple', text: 'No keys yet. Customers see a demo screen and no real money comes in.' }
            : { label: 'Off', tone: 'gray', text: 'No keys yet, so customers are not offered this way to pay.' };
    }
    return g.sandbox
        ? { label: 'Test mode', tone: 'amber', text: `Connected to the ${g.label} test system. No real money comes in.` }
        : { label: 'Live', tone: 'green', text: 'Taking real payments.' };
}

/** Are SSLCommerz and bKash set up? Read only: the keys live in the server's .env. */
export default function PaymentSetup() {
    const { role } = useViewRole();
    const allowed = can(role, 'payment');
    const { data, isError } = useGetPaymentConfigQuery(undefined, { skip: !allowed });
    const c = data?.data;
    if (!allowed) return null;

    return (
        <Card className="mb-4" title="Payment setup" description="How customers pay online. The keys are kept in the server's .env file, never typed here.">
            {!c ? <p className="py-4 text-center text-sm text-gray-400">{isError ? 'Could not load the payment setup.' : 'Loading…'}</p> : (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {c.gateways.map((g) => {
                        const st = stateOf(g, c.demoAllowed);
                        const urls = Object.entries(g.callbacks || {});
                        return (
                            <div key={g.id} className="min-w-0 rounded-xl border border-gray-200 p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-sm font-semibold text-gray-900">{g.label}</h3>
                                    <Badge tone={st.tone}>{st.label}</Badge>
                                </div>
                                <p className="mt-1 text-sm text-gray-500">{st.text}</p>
                                {(g.missing || []).length > 0 ? (
                                    <div className="mt-3">
                                        <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700"><LuTriangleAlert size={13} /> Still missing on the server</p>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {g.missing.map((k) => <code key={k} className="break-all rounded-md bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700">{k}</code>)}
                                        </div>
                                    </div>
                                ) : <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700"><LuCircleCheck size={13} /> All keys are in place</p>}
                                {urls.length > 0 && (
                                    <div className="mt-3 border-t border-gray-100 pt-3">
                                        <p className="text-xs font-medium text-gray-600">Addresses {g.label} calls back</p>
                                        <ul className="mt-1.5 space-y-1.5">
                                            {urls.map(([name, url]) => (
                                                <li key={name} className="flex items-center gap-2">
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block text-[11px] text-gray-400">{words(name)}</span>
                                                        <span className="block break-all font-mono text-[11px] leading-snug text-gray-700">{url}</span>
                                                    </span>
                                                    <button type="button" onClick={() => copy(url)} aria-label={`Copy ${words(name)}`}
                                                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                                                        <LuCopy size={12} /> Copy
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </Card>
    );
}
