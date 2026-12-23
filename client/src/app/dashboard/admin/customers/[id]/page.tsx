/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * One customer: who they are, where they live, every order with what came in and what is
 * still due (Analytics rules — backend report/sales.ts), coupons they used, their website
 * messages, other accounts' orders on the same phone, and staff notes. Staff accounts are
 * not customers: those open from Users.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
    LuMail, LuPhone, LuCalendar, LuPencil, LuBan, LuCircleCheck, LuTrash2, LuShoppingBag, LuWallet, LuMapPin, LuEye,
    LuPlus, LuTicket, LuMessageSquare, LuStickyNote, LuCircleAlert, LuUserRound, LuHourglass,
} from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useGetCustomerProfileQuery, useAddCustomerNoteMutation, useDeleteCustomerNoteMutation } from '@/redux/api/customerApi';
import { getStatusConfig } from '@/lib/orderStatus';
import { canManageUser, canOpen } from '@/components/admin/access';
import { UserFormModal, useUserActions, STATUS_TONE } from '@/components/admin/users/UserForm';
import { customerName } from '@/components/admin/customers/customerCsv';
import {
    PageHeader, Btn, Badge, StatTile, TableCard, TH, TD, TR, EmptyRow, TEXTAREA, taka, fmtDate, fmtDateTime, type Tone,
} from '@/components/admin/ui';

const INQ_STATUS: Record<string, { label: string; tone: Tone }> = {
    pending: { label: 'New', tone: 'amber' }, in_progress: { label: 'In progress', tone: 'sky' },
    replied: { label: 'Replied', tone: 'blue' }, closed: { label: 'Closed', tone: 'green' },
};
const PAY_TONE: Record<string, Tone> = { paid: 'green', partial: 'amber', unpaid: 'gray', pending: 'gray', refunded: 'red', failed: 'red' };
const errMsg = (err: any, fallback: string) => err?.data?.errorMessages?.[0]?.message || err?.data?.message || fallback;

function Info({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-start gap-3">
            <span className="mt-0.5 text-gray-400">{icon}</span>
            <div className="min-w-0">
                <p className="text-xs font-medium text-gray-400">{label}</p>
                <div className="truncate text-sm font-medium text-gray-800">{children}</div>
            </div>
        </div>
    );
}

function Section({ title, icon, count, children, action }: { title: string; icon: React.ReactNode; count?: number; children: React.ReactNode; action?: React.ReactNode }) {
    return (
        <section className="rounded-md border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-gray-900">
                    <span className="text-gray-400">{icon}</span>{title}
                    {count !== undefined && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{count}</span>}
                </h2>
                {action}
            </div>
            {children}
        </section>
    );
}

export default function CustomerDetailPage() {
    const params = useParams();
    const router = useRouter();
    const id = (params?.id as string) || '';
    const me = useSelector((s: RootState) => s.auth.user);

    const { data, isLoading, isFetching, isError, error, refetch } = useGetCustomerProfileQuery(id, { skip: !id });
    const [addNote, { isLoading: addingNote }] = useAddCustomerNoteMutation();
    const [deleteNote] = useDeleteCustomerNoteMutation();
    const { toggleBlock, remove } = useUserActions();
    const [editing, setEditing] = useState(false);
    const [note, setNote] = useState('');

    const back = { href: '/dashboard/admin/customers', label: 'Customers' };

    if (isLoading) {
        return (
            <div className="space-y-4">
                <div className="h-8 w-64 animate-pulse rounded-md bg-gray-100" />
                <div className="h-32 animate-pulse rounded-md bg-gray-100" />
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-md bg-gray-100" />)}</div>
                <div className="h-64 animate-pulse rounded-md bg-gray-100" />
            </div>
        );
    }
    const p = data?.data;
    const status = (error as { status?: number | string } | undefined)?.status;
    if ((isError && (status === 404 || status === 400)) || (!isError && !p)) {
        return <PageHeader title="Customer not found" subtitle={errMsg(error, 'It may have been deleted, or the link is wrong.')} back={back} />;
    }
    if (isError || !p) {
        return (
            <div className="space-y-4">
                <PageHeader title="Could not load this customer" back={back} />
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-700">
                    {errMsg(error, 'The server did not answer. Check the connection and try again.')}{' '}
                    <button type="button" onClick={() => refetch()} disabled={isFetching} className="font-medium text-[var(--color-primary)] underline disabled:opacity-60">
                        {isFetching ? 'Trying…' : 'Try again'}
                    </button>
                </div>
            </div>
        );
    }

    const u = p.customer;
    const t = p.totals;
    const name = customerName(u);
    const manage = canManageUser(me?.role, 'user') && u._id !== me?.id;
    const mayEdit = manage || me?.role === 'manager';
    const orders: any[] = p.orders || [];
    const saved: any[] = p.addresses?.saved || [];
    const fromOrders: any[] = p.addresses?.fromOrders || [];
    const newOrderHref = `/dashboard/admin/orders/new?${u.phone ? `phone=${encodeURIComponent(u.phone)}&` : ''}name=${encodeURIComponent(name)}`;
    // Anyone whose role may open the manual-order page (access.ts) gets the button.
    const mayOrder = canOpen(me?.role, '/dashboard/admin/orders/new');

    const submitNote = async () => {
        if (!note.trim()) return;
        try { await addNote({ id: u._id, text: note.trim() }).unwrap(); setNote(''); toast.success('Note added'); } catch (e) { toast.error(errMsg(e, 'Could not add the note')); }
    };
    const dropNote = async (n: any) => {
        if (!window.confirm('Delete this note?')) return;
        try { await deleteNote({ id: u._id, noteId: n._id }).unwrap(); toast.success('Note deleted'); } catch (e) { toast.error(errMsg(e, 'Could not delete the note')); }
    };

    return (
        <div className="space-y-5">
            <PageHeader
                back={back}
                title={<span className="flex flex-wrap items-center gap-2">{name}
                    <Badge tone={STATUS_TONE[u.status] || 'gray'}><span className="capitalize">{u.status}</span></Badge>
                    {u.guest ? <Badge tone="gray">Guest (by phone)</Badge> : <Badge tone="indigo">Account</Badge>}
                </span>}
                subtitle={t.lastOrderAt ? `Customer since ${fmtDate(u.createdAt)} · last order ${fmtDate(t.lastOrderAt)}` : `Customer since ${fmtDate(u.createdAt)} · no orders yet`}
                actions={<>
                    {mayOrder && <Btn href={newOrderHref} icon={<LuPlus size={15} />}>New order</Btn>}
                    {mayEdit && <Btn icon={<LuPencil size={15} />} onClick={() => setEditing(true)}>Edit</Btn>}
                    {manage && (u.status === 'blocked'
                        ? <Btn icon={<LuCircleCheck size={15} />} onClick={() => toggleBlock(u)}>Unblock</Btn>
                        : <Btn icon={<LuBan size={15} />} onClick={() => toggleBlock(u)}>Block</Btn>)}
                    {manage && <Btn variant="danger" icon={<LuTrash2 size={15} />} onClick={async () => { if (await remove(u)) router.push(back.href); }}>Delete</Btn>}
                </>}
            />

            {u.status === 'blocked' && (
                <p className="flex items-center gap-2 rounded-md border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    <LuCircleAlert size={16} /> Blocked — this customer cannot sign in.
                </p>
            )}

            {/* Who */}
            <section className="rounded-md border border-gray-200 bg-white p-4 shadow-sm">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Info icon={<LuPhone size={16} />} label="Phone">
                        {u.phone ? <a href={`tel:${u.phone}`} className="hover:text-[var(--color-primary)]">{u.phone}</a> : '—'}
                    </Info>
                    <Info icon={<LuMail size={16} />} label="Email">{u.guest ? <span className="text-gray-400">None (guest)</span> : u.email}</Info>
                    <Info icon={<LuCalendar size={16} />} label="Joined">{fmtDateTime(u.createdAt)}</Info>
                    <Info icon={<LuUserRound size={16} />} label="Default discount">{u.defaultDiscount ? `${u.defaultDiscount}%` : 'None'}</Info>
                </div>
            </section>

            {/* Money */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Orders placed" value={t.placed.toLocaleString('en-IN')} icon={<LuShoppingBag size={16} />}
                    hint={`${t.delivered} delivered · ${t.cancelled} cancelled${t.returned ? ` · ${t.returned} returned` : ''}`} />
                <StatTile label="Sales" value={taka(t.sales)} icon={<LuWallet size={16} />} hint={`${t.sold} sold order${t.sold === 1 ? '' : 's'}${t.discount ? ` · ${taka(t.discount)} discount` : ''}`} />
                <StatTile label="Received" value={<span className="text-emerald-700">{taka(t.received)}</span>} hint="On sold orders" />
                <StatTile label="Due" value={<span className={t.due > 0 ? 'text-amber-700' : ''}>{taka(t.due)}</span>} icon={<LuHourglass size={16} />}
                    hint={t.pending ? `+ ${t.pending} not confirmed yet (${taka(t.pendingValue)})` : 'Still to come on sold orders'} />
            </div>

            {/* Orders */}
            <TableCard>
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                    <h2 className="text-[15px] font-semibold text-gray-900">Orders <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">{orders.length}</span></h2>
                    {orders.length > 0 && <Link href={`/dashboard/admin/orders?search=${encodeURIComponent(u.phone || u.email || '')}`} className="text-sm font-medium text-[var(--color-primary)] hover:underline">Open in Orders</Link>}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px]">
                        <thead>
                            <tr>
                                <th className={TH}>Order</th>
                                <th className={TH}>Date</th>
                                <th className={TH}>Products</th>
                                <th className={`${TH} text-right`}>Total</th>
                                <th className={`${TH} text-right`}>Received</th>
                                <th className={`${TH} text-right`}>Due</th>
                                <th className={TH}>Payment</th>
                                <th className={TH}>Status</th>
                                <th className={`${TH} w-12`} />
                            </tr>
                        </thead>
                        <tbody>
                            {orders.length === 0 ? <EmptyRow colSpan={9}>No orders yet.</EmptyRow> : orders.map((o) => (
                                <tr key={o._id} className={TR}>
                                    <td className={`${TD} font-semibold text-gray-900`}>
                                        <Link href={`/dashboard/admin/orders/${o._id}`} className="hover:text-[var(--color-primary)]">{o.orderId}</Link>
                                        {o.coupons?.length > 0 && <p className="mt-0.5 text-[11px] font-normal text-orange-600">{o.coupons.join(', ')}</p>}
                                    </td>
                                    <td className={`${TD} whitespace-nowrap text-gray-500`}>{fmtDate(o.createdAt)}</td>
                                    <td className={`${TD} max-w-[220px]`}>
                                        <p className="truncate" title={o.itemNames.join(', ')}>{o.itemNames.join(', ') || '—'}</p>
                                        <p className="text-[11px] text-gray-400">{o.items} pc{o.items === 1 ? '' : 's'}{o.city ? ` · ${o.city}` : ''}</p>
                                    </td>
                                    <td className={`${TD} whitespace-nowrap text-right font-medium`}>{taka(o.total)}</td>
                                    <td className={`${TD} whitespace-nowrap text-right text-emerald-700`}>{o.received ? taka(o.received) : <span className="text-gray-300">—</span>}</td>
                                    <td className={`${TD} whitespace-nowrap text-right ${o.due > 0 ? 'font-medium text-amber-700' : 'text-gray-300'}`}>{o.due > 0 ? taka(o.due) : '—'}</td>
                                    <td className={TD}>
                                        <Badge tone={PAY_TONE[o.paymentStatus] || 'gray'}><span className="capitalize">{o.paymentStatus || '—'}</span></Badge>
                                        <p className="mt-0.5 text-[11px] capitalize text-gray-400">{o.paymentMethod || ''}</p>
                                    </td>
                                    <td className={TD}>
                                        <Badge tone={o.sold ? 'green' : o.status === 'pending' ? 'amber' : 'gray'}>{getStatusConfig(o.status).label}</Badge>
                                        {!o.sold && o.status !== 'pending' && <p className="mt-0.5 text-[11px] text-gray-400">Not a sale</p>}
                                    </td>
                                    <td className={`${TD} text-right`}>
                                        <Link href={`/dashboard/admin/orders/${o._id}`} aria-label="View order" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                                            <LuEye size={16} />
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </TableCard>

            <div className="grid gap-5 lg:grid-cols-2">
                {/* Addresses */}
                <Section title="Addresses" icon={<LuMapPin size={16} />} count={saved.length + fromOrders.length}>
                    <div className="space-y-2 p-4">
                        {saved.length + fromOrders.length === 0 && <p className="text-sm text-gray-400">No address yet.</p>}
                        {saved.map((a, i) => (
                            <div key={a._id || `saved-${i}`} className="rounded-md border border-gray-200 p-3 text-sm text-gray-700">
                                <p className="flex items-center gap-1.5 font-medium text-gray-900">{a.label || 'Saved'}{a.isDefault && <Badge tone="green">Default</Badge>}<Badge tone="indigo">Saved</Badge></p>
                                <p className="mt-1">{a.fullName} · {a.phone}</p>
                                <p className="text-gray-500">{[a.address, a.area, a.city, a.postalCode].filter(Boolean).join(', ')}</p>
                            </div>
                        ))}
                        {fromOrders.map((a, i) => (
                            <div key={i} className="rounded-md border border-gray-200 p-3 text-sm text-gray-700">
                                <p className="flex flex-wrap items-center gap-1.5 font-medium text-gray-900">
                                    {a.fullName} · {a.phone}
                                    <span className="text-xs font-normal text-gray-400">{a.orders} order{a.orders === 1 ? '' : 's'} · last {fmtDate(a.lastUsed)}</span>
                                </p>
                                <p className="text-gray-500">{[a.address, a.area && a.area !== a.city ? a.area : '', a.city].filter(Boolean).join(', ')}</p>
                            </div>
                        ))}
                    </div>
                </Section>

                {/* Coupons */}
                <Section title="Coupons used" icon={<LuTicket size={16} />} count={p.coupons.length}>
                    {p.coupons.length === 0 ? <p className="p-4 text-sm text-gray-400">No coupon used.</p> : (
                        <ul className="divide-y divide-gray-100">
                            {p.coupons.map((cp: any) => (
                                <li key={cp.code} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                                    <span><span className="font-mono font-semibold text-orange-700">{cp.code}</span>
                                        <span className="ml-2 text-xs text-gray-400">{cp.orderIds.slice(0, 4).join(', ')}{cp.orderIds.length > 4 ? '…' : ''}</span></span>
                                    <span className="whitespace-nowrap text-xs text-gray-500">{cp.orders}× · last {fmtDate(cp.lastUsed)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                {/* Inquiries */}
                <Section title="Inquiries" icon={<LuMessageSquare size={16} />} count={p.inquiries.length}
                    action={p.inquiries.length > 0 && <Link href={`/dashboard/admin/inquiries?search=${encodeURIComponent(u.phone || '')}`} className="text-sm font-medium text-[var(--color-primary)] hover:underline">Open in Inquiries</Link>}>
                    {p.inquiries.length === 0 ? <p className="p-4 text-sm text-gray-400">No website messages from this phone or email.</p> : (
                        <ul className="divide-y divide-gray-100">
                            {p.inquiries.map((q: any) => (
                                <li key={q._id} className="px-4 py-2.5 text-sm">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs text-gray-400">{fmtDateTime(q.createdAt)}{q.product?.name ? ` · ${q.product.name}` : ''}</span>
                                        <Badge tone={INQ_STATUS[q.status]?.tone || 'gray'}>{INQ_STATUS[q.status]?.label || q.status}</Badge>
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-gray-700">{q.message}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                {/* Notes */}
                <Section title="Notes" icon={<LuStickyNote size={16} />} count={p.notes.length}>
                    <div className="p-4">
                        <textarea rows={2} className={TEXTAREA} placeholder="A note for the team — e.g. prefers evening calls" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
                        <div className="mt-2 flex justify-end">
                            <Btn variant="primary" onClick={submitNote} disabled={addingNote || !note.trim()}>{addingNote ? 'Saving…' : 'Add note'}</Btn>
                        </div>
                        {p.notes.length > 0 && (
                            <ul className="mt-3 space-y-2">
                                {p.notes.map((n: any) => {
                                    const mayDelete = String(n.by?.id) === String(me?.id) || ['superadmin', 'admin'].includes(String(me?.role));
                                    return (
                                        <li key={n._id} className="rounded-md bg-gray-50 px-3 py-2 text-sm">
                                            <p className="whitespace-pre-line text-gray-800">{n.text}</p>
                                            <p className="mt-1 flex items-center justify-between text-[11px] text-gray-400">
                                                <span>{n.by?.name || 'Staff'} · {fmtDateTime(n.createdAt)}</span>
                                                {mayDelete && <button type="button" onClick={() => dropNote(n)} className="text-red-500 hover:underline">Delete</button>}
                                            </p>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </Section>
            </div>

            {p.otherOrders?.length > 0 && (
                <Section title="Same phone, other accounts" icon={<LuCircleAlert size={16} />} count={p.otherOrders.length}>
                    <p className="px-4 pt-3 text-xs text-gray-500">These orders were placed under another customer account with this phone number. They are not counted above.</p>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px]">
                            <tbody>
                                {p.otherOrders.map((o: any) => (
                                    <tr key={o._id} className={TR}>
                                        <td className={`${TD} font-semibold`}><Link href={`/dashboard/admin/orders/${o._id}`} className="hover:text-[var(--color-primary)]">{o.orderId}</Link></td>
                                        <td className={`${TD} text-gray-500`}>{fmtDate(o.createdAt)}</td>
                                        <td className={TD}>{o.shippingAddress?.fullName}</td>
                                        <td className={`${TD} text-right`}>{taka(o.total)}</td>
                                        <td className={TD}><Badge>{getStatusConfig(o.status).label}</Badge></td>
                                        <td className={`${TD} text-right`}><Link href={`/dashboard/admin/customers/${o.user}`} className="text-sm text-[var(--color-primary)] hover:underline">That account</Link></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Section>
            )}

            {editing && <UserFormModal user={u} onClose={() => setEditing(false)} />}
        </div>
    );
}
