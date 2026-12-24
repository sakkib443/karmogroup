"use client";

import React, { useState } from 'react';
import { LuPhone, LuGlobe, LuLockOpen } from 'react-icons/lu';
import { toast } from 'react-hot-toast';
import { Btn, Card, Field, INPUT, LoadFailed, Modal, Segmented, fmtDateTime } from '@/components/admin/ui';
import { useGetFraudBlocksQuery, useAddFraudBlockMutation, useRemoveFraudBlockMutation, type IFraudBlock } from '@/redux/api/fraudApi';

const apiError = (e: unknown, fallback: string) =>
    (e as { data?: { message?: string } })?.data?.message || fallback;

/** Phones and IPs that cannot place an order: see them, add one, let one back in. */
export default function BlockedList() {
    const { data, isLoading, isError, refetch } = useGetFraudBlocksQuery();
    const [addBlock, { isLoading: adding }] = useAddFraudBlockMutation();
    const [removeBlock, { isLoading: removing }] = useRemoveFraudBlockMutation();
    const [type, setType] = useState<'phone' | 'ip'>('phone');
    const [value, setValue] = useState('');
    const [reason, setReason] = useState('');
    const [unblock, setUnblock] = useState<IFraudBlock | null>(null);
    const list = data?.data || [];
    const ready = !!value.trim() && reason.trim().length >= 3;

    const add = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ready) return;
        try {
            await addBlock({ type, value: value.trim(), reason: reason.trim() }).unwrap();
            toast.success(`${value.trim()} is blocked`);
            setValue(''); setReason('');
        } catch (err) {
            toast.error(apiError(err, 'Could not block it'));
        }
    };
    const remove = async () => {
        if (!unblock) return;
        try {
            await removeBlock(unblock._id).unwrap();
            toast.success(`${unblock.value} can order again`);
            setUnblock(null);
        } catch (err) {
            toast.error(apiError(err, 'Could not unblock it'));
        }
    };

    return (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_1fr]">
            <Card title="Block someone" description="They will be asked to call us instead of ordering.">
                <form onSubmit={add} className="space-y-4">
                    <Segmented value={type} onChange={(t) => { setType(t); setValue(''); }} options={[{ value: 'phone', label: 'Phone' }, { value: 'ip', label: 'IP address' }]} />
                    <Field label={type === 'phone' ? 'Phone number' : 'IP address'} required
                        hint={type === 'ip' ? 'Many mobile users share one IP, so this can stop good customers too.' : undefined}>
                        <input className={INPUT} value={value} onChange={(e) => setValue(e.target.value)} inputMode={type === 'phone' ? 'tel' : 'text'}
                            placeholder={type === 'phone' ? '01XXXXXXXXX' : 'e.g. 103.10.20.30'} />
                    </Field>
                    <Field label="Reason" required>
                        <input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. 3 fake orders this week" />
                    </Field>
                    <Btn type="submit" variant="danger" className="w-full" disabled={!ready || adding}>{adding ? 'Blocking…' : 'Block'}</Btn>
                </form>
            </Card>

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                <p className="border-b border-gray-100 px-4 py-3 text-sm font-semibold text-gray-900">Blocked now <span className="ml-1 font-normal tabular-nums text-gray-400">{list.length}</span></p>
                {!list.length ? (
                    <p className="px-5 py-12 text-center text-sm text-gray-500">{isLoading ? 'Loading…' : isError ? <LoadFailed onRetry={refetch} /> : 'Nobody is blocked.'}</p>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {list.map((b) => (
                            <li key={b._id} className="flex items-center gap-3 px-4 py-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500" title={b.type === 'ip' ? 'IP address' : 'Phone'}>
                                    {b.type === 'ip' ? <LuGlobe size={16} /> : <LuPhone size={16} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block break-all font-mono text-sm font-medium text-gray-900">{b.value}</span>
                                    {b.reason && <span className="block break-words text-xs text-gray-600">{b.reason}</span>}
                                    <span className="block text-xs text-gray-400">{[b.by?.name, fmtDateTime(b.createdAt)].filter(Boolean).join(' · ')}</span>
                                </span>
                                <Btn className="shrink-0 px-3! text-xs!" icon={<LuLockOpen size={13} />} onClick={() => setUnblock(b)}>Unblock</Btn>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <Modal open={!!unblock} onClose={() => setUnblock(null)} width="max-w-sm" title={`Unblock ${unblock?.value || ''}?`}
                footer={<>
                    <Btn onClick={() => setUnblock(null)} disabled={removing}>Keep blocked</Btn>
                    <Btn variant="primary" onClick={remove} disabled={removing}>{removing ? 'Saving…' : 'Unblock'}</Btn>
                </>}>
                <p className="text-sm text-gray-600">{unblock?.type === 'ip' ? 'Orders from this IP' : 'Orders with this phone number'} will be accepted again.</p>
                {unblock?.reason && <p className="mt-2 text-xs text-gray-400">Blocked for: {unblock.reason}</p>}
            </Modal>
        </div>
    );
}
