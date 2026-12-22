/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * One inquiry, opened from the Inquiries list: the message, who it is (and their customer
 * account if the number is known), status, hand-over to a staff member, notes, an SMS or
 * email reply, the whole log and their other messages.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FaWhatsapp } from 'react-icons/fa';
import { LuPhone, LuPlus, LuTrash2, LuSend, LuUserRound, LuMessageSquare, LuCircleAlert } from 'react-icons/lu';
import {
    useGetInquiryQuery, useGetInquiryStaffQuery, useUpdateInquiryStatusMutation, useAddInquiryNoteMutation,
    useAssignInquiryMutation, useReplyInquiryMutation, useDeleteInquiryMutation,
} from '@/redux/api/inquiryApi';
import { Modal, Btn, Badge, SelectPill, Segmented, TEXTAREA, taka, fmtDate, fmtDateTime, cx, type Tone } from '@/components/admin/ui';

export const INQ_STATUS: Record<string, { label: string; tone: Tone }> = {
    pending: { label: 'New', tone: 'amber' },
    in_progress: { label: 'In progress', tone: 'sky' },
    replied: { label: 'Replied', tone: 'blue' },
    closed: { label: 'Closed', tone: 'green' },
};
export const INQ_SOURCE: Record<string, string> = { contact_form: 'Contact form', chat: 'Chat', product: 'Product page' };
export const isMobile = (p: string) => /^01\d{9}$/.test(p);
export const waLink = (p: string) => `https://wa.me/88${p}`;

const errMsg = (e: any, fallback: string) => e?.data?.message || fallback;
const LOG_LABEL: Record<string, string> = { note: 'Note', status: 'Status', assign: 'Hand-over', sms: 'SMS reply', email: 'Email reply' };

export default function InquiryDetail({ id, onClose, canDelete }: { id: string; onClose: () => void; canDelete: boolean }) {
    const { data, isLoading, isError } = useGetInquiryQuery(id);
    const { data: staffData } = useGetInquiryStaffQuery();
    const [updateStatus, { isLoading: savingStatus }] = useUpdateInquiryStatusMutation();
    const [addNote, { isLoading: savingNote }] = useAddInquiryNoteMutation();
    const [assign, { isLoading: assigning }] = useAssignInquiryMutation();
    const [reply, { isLoading: replying }] = useReplyInquiryMutation();
    const [remove] = useDeleteInquiryMutation();
    const [note, setNote] = useState('');
    const [channel, setChannel] = useState<'sms' | 'email'>('sms');
    const [message, setMessage] = useState('');

    const d = data?.data;
    const q = d?.inquiry;
    const staff: any[] = staffData?.data || [];

    const setStatus = async (status: string) => {
        try { await updateStatus({ id, data: { status } }).unwrap(); toast.success(`Marked ${INQ_STATUS[status].label}`); } catch (e) { toast.error(errMsg(e, 'Could not save')); }
    };
    const saveNote = async () => {
        if (!note.trim()) return;
        try { await addNote({ id, text: note.trim() }).unwrap(); setNote(''); toast.success('Note added'); } catch (e) { toast.error(errMsg(e, 'Could not add the note')); }
    };
    const handTo = async (staffId: string) => {
        try { await assign({ id, staffId: staffId === 'none' ? '' : staffId }).unwrap(); toast.success(staffId === 'none' ? 'Unassigned' : 'Assigned'); } catch (e) { toast.error(errMsg(e, 'Could not assign')); }
    };
    const sendReply = async () => {
        if (!message.trim()) return;
        const to = ch === 'sms' ? d?.reply?.sms?.to : d?.reply?.email?.to;
        if (!window.confirm(`Send this ${ch === 'sms' ? 'SMS' : 'email'} to ${to}?`)) return;
        try {
            const r = await reply({ id, channel: ch, message: message.trim() }).unwrap();
            if (r?.data?.result?.status === 'sent') { toast.success(r.message || 'Reply sent'); setMessage(''); } else toast.error(r?.message || 'Reply not sent');
        } catch (e) { toast.error(errMsg(e, 'Could not send')); }
    };
    const del = async () => {
        if (!q || !window.confirm(`Delete the message from ${q.name}? This cannot be undone.`)) return;
        try { await remove(id).unwrap(); toast.success('Deleted'); onClose(); } catch (e) { toast.error(errMsg(e, 'Could not delete')); }
    };

    const replyOptions = [
        ...(d?.reply?.sms ? [{ value: 'sms' as const, label: 'SMS' }] : []),
        ...(d?.reply?.email ? [{ value: 'email' as const, label: 'Email' }] : []),
    ];
    // The picked channel, or the one this person can be reached by.
    const ch: 'sms' | 'email' = replyOptions.some((o) => o.value === channel) ? channel : replyOptions[0]?.value || 'sms';
    const replyTarget = ch === 'sms' ? d?.reply?.sms : d?.reply?.email;
    const assignedId = q?.assignedTo?.id ? String(q.assignedTo.id) : 'none';
    const staffOptions = [{ value: 'none', label: 'Anyone (unassigned)' }, ...staff.map((s) => ({ value: String(s._id), label: `${s.name} · ${s.role.replace('_', ' ')}` }))];
    if (assignedId !== 'none' && !staff.some((s) => String(s._id) === assignedId)) staffOptions.push({ value: assignedId, label: q?.assignedTo?.name || 'Staff' });
    const name = q?.name || '';
    const contact = String(q?.phone || '');

    return (
        <Modal open onClose={onClose} width="max-w-3xl"
            title={q ? <span className="flex flex-wrap items-center gap-2">{q.name} <span className="font-mono text-sm font-normal text-gray-500">{q.phone}</span>
                <Badge tone={INQ_STATUS[q.status]?.tone || 'gray'}>{INQ_STATUS[q.status]?.label || q.status}</Badge></span> : 'Inquiry'}
            subtitle={q ? `${fmtDateTime(q.createdAt)} · ${INQ_SOURCE[q.source || 'contact_form']}${q.product?.name ? ` · ${q.product.name}` : q.page ? ` · ${q.page}` : ''}` : ''}
            footer={q && <>
                {canDelete && <Btn variant="ghost" icon={<LuTrash2 size={14} />} onClick={del} className="mr-auto text-red-600">Delete</Btn>}
                {(['pending', 'in_progress', 'replied', 'closed'] as const).filter((s) => s !== q.status).map((s) => (
                    <Btn key={s} variant={s === 'closed' ? 'primary' : 'secondary'} onClick={() => setStatus(s)} disabled={savingStatus}>
                        {s === 'pending' ? 'Back to New' : INQ_STATUS[s].label}
                    </Btn>
                ))}
            </>}>
            {isLoading ? (
                <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-md bg-gray-100" />)}</div>
            ) : isError || !q ? (
                <p className="py-10 text-center text-sm text-gray-500">Could not load this message. It may have been deleted.</p>
            ) : (
                <div className="space-y-5">
                    <p className="whitespace-pre-line rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-800">{q.message}</p>
                    {q.email && <p className="-mt-3 text-xs text-gray-500">Email given: <span className="font-medium text-gray-700">{q.email}</span></p>}

                    <div className="flex flex-wrap gap-2">
                        {isMobile(contact) && <>
                            <a href={`tel:${contact}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 text-sm font-semibold text-white"><LuPhone size={14} /> Call {contact}</a>
                            <a href={waLink(contact)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 px-4 text-sm font-semibold text-emerald-700"><FaWhatsapp size={15} /> WhatsApp</a>
                        </>}
                        <Link href={`/dashboard/admin/orders/new?${new URLSearchParams({ ...(isMobile(contact) ? { phone: contact } : {}), name }).toString()}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"><LuPlus size={14} /> New order</Link>
                    </div>

                    {/* Who */}
                    <div className="rounded-md border border-gray-200 px-4 py-3 text-sm">
                        {d.customer ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="flex items-center gap-2 text-gray-700"><LuUserRound size={15} className="text-gray-400" />
                                    Customer since {fmtDate(d.customer.createdAt)} · {d.customer.orders.count} order{d.customer.orders.count === 1 ? '' : 's'} · {taka(d.customer.orders.sales)} sales
                                    {d.customer.orders.last && <span className="text-gray-400">· last {d.customer.orders.last.orderId}</span>}
                                </span>
                                <Link href={`/dashboard/admin/customers/${d.customer._id}`} className="font-medium text-[var(--color-primary)] hover:underline">Open customer</Link>
                            </div>
                        ) : <span className="flex items-center gap-2 text-gray-500"><LuUserRound size={15} className="text-gray-400" /> Not a customer yet — no account with this number.</span>}
                    </div>

                    {/* Hand-over */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <span className="w-28 shrink-0 text-sm font-medium text-gray-700">Assigned to</span>
                        <SelectPill ariaLabel="Assigned to" value={assignedId} onChange={handTo} options={staffOptions} className={cx('sm:w-72', assigning && 'opacity-60')} />
                    </div>

                    {/* Note */}
                    <div>
                        <p className="mb-1.5 text-sm font-medium text-gray-700">Add a note</p>
                        <textarea rows={2} className={TEXTAREA} maxLength={2000} placeholder="What was said on the call, what to do next…" value={note} onChange={(e) => setNote(e.target.value)} />
                        <div className="mt-2 flex justify-end"><Btn onClick={saveNote} disabled={savingNote || !note.trim()}>{savingNote ? 'Saving…' : 'Add note'}</Btn></div>
                    </div>

                    {/* Reply */}
                    <div className="rounded-md border border-gray-200 p-4">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-gray-700">Reply</p>
                            {replyOptions.length > 1 && <Segmented value={ch} onChange={setChannel} options={replyOptions} />}
                        </div>
                        {!replyOptions.length ? <p className="text-sm text-gray-500">No mobile number or email to reply to — call or WhatsApp instead.</p> : <>
                            <p className="mb-2 text-xs text-gray-500">To <span className="font-medium text-gray-700">{replyTarget?.to}</span> by {ch === 'sms' ? 'SMS' : 'email'}</p>
                            {replyTarget && !replyTarget.ready && (
                                <p className="mb-2 flex items-center gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800"><LuCircleAlert size={14} />
                                    {ch === 'sms' ? 'The SMS gateway is not set up on the server, so the SMS will not go out.' : 'Email (SMTP) is not set up on the server, so the email will not go out.'}
                                </p>
                            )}
                            <textarea rows={3} className={TEXTAREA} maxLength={ch === 'sms' ? 480 : 4000} value={message} onChange={(e) => setMessage(e.target.value)}
                                placeholder={ch === 'sms' ? 'Short reply — it goes as an SMS from Karmo' : 'Your reply'} />
                            <div className="mt-2 flex items-center justify-between">
                                <span className="text-xs text-gray-400">{ch === 'sms' ? `${message.length}/480 · ${Math.max(1, Math.ceil(message.length / (/[^\x00-\x7F]/.test(message) ? 67 : 153)))} SMS` : ''}</span>
                                <Btn variant="primary" icon={<LuSend size={14} />} onClick={sendReply} disabled={replying || !message.trim()}>{replying ? 'Sending…' : 'Send reply'}</Btn>
                            </div>
                        </>}
                    </div>

                    {/* Log */}
                    <div>
                        <p className="mb-2 text-sm font-medium text-gray-700">History</p>
                        <ol className="space-y-2 border-l border-gray-200 pl-4">
                            <li className="relative text-xs text-gray-500"><span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-gray-300" />{fmtDateTime(q.createdAt)} · Message received from the {INQ_SOURCE[q.source || 'contact_form'].toLowerCase()}</li>
                            {(q.log || []).map((l: any) => (
                                <li key={l._id} className="relative text-sm">
                                    <span className={cx('absolute -left-[21px] top-1.5 h-2 w-2 rounded-full', l.kind === 'status' ? 'bg-sky-400' : l.kind === 'note' ? 'bg-gray-400' : l.kind === 'assign' ? 'bg-violet-400' : l.result === 'sent' ? 'bg-emerald-500' : 'bg-red-400')} />
                                    <p className="text-xs text-gray-400">{fmtDateTime(l.at)} · {l.by?.name || 'Staff'} · {LOG_LABEL[l.kind] || l.kind}
                                        {(l.kind === 'sms' || l.kind === 'email') && <> to {l.to} · <span className={l.result === 'sent' ? 'text-emerald-600' : 'text-red-500'}>{l.result === 'sent' ? 'sent' : l.result === 'not_configured' ? 'not sent (not set up)' : 'failed'}</span></>}
                                    </p>
                                    {l.kind === 'status' ? <p className="text-gray-700">Marked <b className="font-medium">{INQ_STATUS[l.status]?.label || l.status}</b></p>
                                        : <p className="whitespace-pre-line text-gray-700">{l.text}</p>}
                                    {l.error && <p className="text-xs text-red-500">{l.error}</p>}
                                </li>
                            ))}
                            {!q.log?.length && q.adminReply && (
                                <li className="relative text-sm"><span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-gray-400" />
                                    <p className="text-xs text-gray-400">{q.handledAt ? fmtDateTime(q.handledAt) : ''} · {q.handledBy?.name || 'Staff'} · Note</p>
                                    <p className="whitespace-pre-line text-gray-700">{q.adminReply}</p>
                                </li>
                            )}
                        </ol>
                    </div>

                    {d.others?.length > 0 && (
                        <div>
                            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-gray-700"><LuMessageSquare size={14} /> Other messages from this number ({d.others.length})</p>
                            <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
                                {d.others.map((o: any) => (
                                    <li key={o._id} className="px-3 py-2 text-sm">
                                        <div className="flex items-center justify-between gap-2 text-xs text-gray-400">
                                            <span>{fmtDateTime(o.createdAt)} · {INQ_SOURCE[o.source || 'contact_form']}</span>
                                            <Badge tone={INQ_STATUS[o.status]?.tone || 'gray'}>{INQ_STATUS[o.status]?.label || o.status}</Badge>
                                        </div>
                                        <p className="mt-0.5 line-clamp-2 text-gray-700">{o.message}</p>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}
