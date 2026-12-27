/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    LuPlus, LuEye, LuBan, LuCircleCheck, LuPencil, LuUsers, LuTrash2, LuGift, LuShoppingCart, LuDownload, LuX, LuTrophy,
} from 'react-icons/lu';
import PageGuide from '@/components/admin/PageGuide';
import { canManageUser } from '@/components/admin/access';
import { UserFormModal, useUserActions } from '@/components/admin/users/UserForm';
import { useUpdateUserMutation, useCreateCustomerMutation } from '@/redux/api/userApi';
import { useGetCustomerListQuery, useLazyExportCustomersQuery, type CustomerQuery } from '@/redux/api/customerApi';
import { BD_DIVISIONS, BD_DISTRICTS, getDistrict, getDivision, districtTerms, divisionTerms } from '@/lib/bdGeo';
import DownloadMenu from '@/components/admin/DownloadMenu';
import { customersReport, customerName } from '@/components/admin/customers/customerCsv';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useViewRole } from '@/components/admin/viewRole';
import toast from 'react-hot-toast';
import {
    PageHeader, Btn, SearchInput, SelectPill, FilterBar, StatTile, Badge, TableCard,
    TH, TD, TR, EmptyRow, SkeletonRows, Pager, RowMenu, Modal, Field, INPUT, taka, fmtDate, type Tone,
} from '@/components/admin/ui';

// Buyers only (role "user"); staff accounts are on Settings → Users and never listed here.
// Everyone who orders becomes a customer (a guest or phone order makes the account from the
// phone number), and so does everyone who signs up. Sales / Received / Due follow the
// Analytics rules (backend report/sales.ts): sold orders only, sales = received + due.
const PAGE_SIZE = 20;
const COLS = 10;

const STATUS_TONE: Record<string, Tone> = { active: 'green', blocked: 'red', pending: 'amber' };

function useDebounced<T>(value: T, ms = 300) {
    const [v, setV] = useState(value);
    useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
    return v;
}

const errMsg = (err: any, fallback: string) =>
    err?.data?.errorMessages?.[0]?.message || err?.data?.message || fallback;

const EMPTY_CUSTOMER = { firstName: '', lastName: '', phone: '', email: '', defaultDiscount: '', loyaltyPoints: '' };
const DATE_INPUT = 'h-10 rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-700 outline-none focus:border-[var(--color-primary)]';
const n = (v: number) => (v || 0).toLocaleString('en-IN');

export default function CustomersPage() {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [orders, setOrders] = useState('all');
    const [joined, setJoined] = useState('all');
    const [account, setAccount] = useState('all');
    const [division, setDivision] = useState('all');
    const [district, setDistrict] = useState('all');
    const [joinedFrom, setJoinedFrom] = useState('');
    const [joinedTo, setJoinedTo] = useState('');
    const [sort, setSort] = useState('recent');
    const [page, setPage] = useState(1);
    const q = useDebounced(search);

    const currentUser = useSelector((s: RootState) => s.auth.user);
    /* The role on screen: your own, or the one you logged in as from the account menu. */
    const { role: myRole } = useViewRole();

    // Division / district → every spelling, matched on the customers' order addresses.
    const places = useMemo(() => {
        const dist = district !== 'all' ? getDistrict(district) : undefined;
        const div = !dist && division !== 'all' ? getDivision(division) : undefined;
        const terms = dist ? districtTerms(dist) : div ? divisionTerms(div) : [];
        return terms.length ? terms.join('|') : undefined;
    }, [division, district]);
    const districtOptions = useMemo(() => {
        const list = division !== 'all' ? BD_DISTRICTS.filter((x) => x.division === division) : BD_DISTRICTS;
        return [{ value: 'all', label: 'All districts' }, ...list.map((x) => ({ value: x.key, label: x.name }))];
    }, [division]);

    const filters: CustomerQuery = {
        status: status !== 'all' ? status : undefined,
        orders: orders !== 'all' ? orders : undefined,
        joined: joined !== 'all' ? joined : undefined,
        account: account !== 'all' ? account : undefined,
        joinedFrom: joinedFrom || undefined,
        joinedTo: joinedTo || undefined,
        places,
        sort,
        search: q || undefined,
    };
    const { data: usersData, isLoading, isFetching, isError, refetch } = useGetCustomerListQuery({ ...filters, page, limit: PAGE_SIZE });
    const [exportRows] = useLazyExportCustomersQuery();
    const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
    const [createCustomer, { isLoading: isCreatingCustomer }] = useCreateCustomerMutation();

    const rows = usersData?.data?.customers || [];
    const meta = usersData?.meta || { total: 0, totalPages: 1 };
    const c = usersData?.data?.stats;
    const filtered = !!(search || status !== 'all' || orders !== 'all' || joined !== 'all' || account !== 'all' || places || joinedFrom || joinedTo);

    const reset = () => {
        setSearch(''); setStatus('all'); setOrders('all'); setJoined('all'); setAccount('all');
        setDivision('all'); setDistrict('all'); setJoinedFrom(''); setJoinedTo(''); setPage(1);
    };
    const pick = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };

    const report = async () => {
        const list = (await exportRows(filters).unwrap())?.data || [];
        if (!list.length) return null;
        const words: Record<string, string> = { ordered: 'Has ordered', repeat: 'Repeat buyers', due: 'Money due', never: 'Never ordered', guest: 'Guests (by phone)', account: 'With account', active: 'Active', blocked: 'Blocked', pending: 'Pending', order: 'By ordering', signup: 'By signing up' };
        const on = (label: string, v: string, name = words[v]) => (v !== 'all' && v ? `${label}: ${name || v}` : '');
        const joinedDates = joinedFrom || joinedTo ? `Joined ${[joinedFrom && `from ${fmtDate(joinedFrom)}`, joinedTo && `to ${fmtDate(joinedTo)}`].filter(Boolean).join(' ')}` : 'All customers, all time';
        return customersReport(list, joinedDates, [
            on('Orders', orders), on('Type', account), on('Status', status), on('Division', division, getDivision(division)?.name), on('District', district, getDistrict(district)?.name), on('Joined', joined), q && `Search: ${q}`,
        ].filter(Boolean) as string[]);
    };

    /* ─── Add customer ─── */
    const [addOpen, setAddOpen] = useState(false);
    const [cForm, setCForm] = useState(EMPTY_CUSTOMER);

    const handleAddCustomer = async () => {
        if (!cForm.firstName.trim() || !cForm.phone.trim()) {
            toast.error('Name and phone number are required');
            return;
        }
        try {
            await createCustomer({
                firstName: cForm.firstName.trim(),
                lastName: cForm.lastName.trim() || undefined,
                phone: cForm.phone.trim(),
                email: cForm.email.trim() || undefined,
                defaultDiscount: cForm.defaultDiscount ? Number(cForm.defaultDiscount) : undefined,
            }).unwrap();
            toast.success('Customer added');
            setAddOpen(false);
            setCForm(EMPTY_CUSTOMER);
        } catch (err: any) {
            toast.error(errMsg(err, 'Failed to add customer'));
        }
    };

    /* ─── Discount ─── */
    const [editing, setEditing] = useState<any>(null);
    const [lForm, setLForm] = useState({ defaultDiscount: '0' });
    const openLoyalty = (u: any) => { setEditing(u); setLForm({ defaultDiscount: String(u.defaultDiscount || 0) }); };
    const handleSaveLoyalty = async () => {
        const discount = Number(lForm.defaultDiscount || 0);
        if (!(discount >= 0 && discount <= 100)) { toast.error('Discount must be between 0 and 100%'); return; }
        try {
            await updateUser({ id: editing._id, defaultDiscount: discount }).unwrap();
            toast.success('Saved');
            setEditing(null);
        } catch (err: any) {
            toast.error(errMsg(err, 'Failed to save'));
        }
    };

    /* ─── Edit / block / delete ─── */
    const manage = canManageUser(myRole, 'user');
    // Managers also correct a customer's details and password (not block or delete).
    const mayEdit = manage || myRole === 'manager';
    const [editingUser, setEditingUser] = useState<any>(null);
    const { toggleBlock: handleToggleBlock, remove } = useUserActions();
    const canBlock = (u: any) => manage && u._id !== currentUser?.id;

    return (
        <div>
            <PageHeader
                title="Customers"
                subtitle="Everyone who ordered or signed up — what they bought, paid and still owe."
                actions={<>
                    <DownloadMenu report={report} disabled={!meta.total} className="!h-10 !bg-white !text-gray-800 border border-gray-200 hover:!bg-gray-50" />
                    <Btn variant="primary" icon={<LuPlus size={16} />} onClick={() => setAddOpen(true)}>Add customer</Btn>
                    <PageGuide page="customers" />
                </>}
            />

            <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label="Customers" value={c ? n(c.total) : '…'} hint={c ? `${n(c.ordered)} ordered · ${n(c.never)} never` : undefined}
                    active={orders === 'all'} onClick={() => pick(setOrders)('all')} />
                <StatTile label="New this month" value={c ? n(c.newThisMonth) : '…'} hint={c ? `${n(c.fromOrders)} joined by ordering · ${n(c.guests)} guests` : undefined} />
                <StatTile label="Repeat buyers" value={c ? n(c.repeat) : '…'} hint="2 or more orders that stand" active={orders === 'repeat'} onClick={() => pick(setOrders)('repeat')} />
                <StatTile label="Sales" value={c ? taka(c.sales) : '…'} hint={c ? `${taka(c.received)} received · ${taka(c.due)} due` : undefined}
                    active={orders === 'due'} onClick={() => pick(setOrders)(orders === 'due' ? 'all' : 'due')} />
            </div>

            {!!c?.top?.length && (
                <div className="mb-5 flex flex-wrap items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-2.5 text-sm">
                    <span className="flex items-center gap-1.5 font-medium text-gray-700"><LuTrophy size={15} className="text-amber-500" /> Top spenders</span>
                    {c.top.map((t, i) => (
                        <Link key={t._id} href={`/dashboard/admin/customers/${t._id}`}
                            className="inline-flex items-center gap-1.5 rounded-md bg-amber-50/60 px-2 py-1 text-xs text-gray-700 hover:bg-amber-50">
                            <span className="font-semibold text-amber-700">{i + 1}</span>
                            <span className="font-medium text-gray-900">{customerName(t)}</span>
                            <span className="text-gray-500">{taka(t.sales)} · {t.soldOrders} order{t.soldOrders === 1 ? '' : 's'}</span>
                        </Link>
                    ))}
                </div>
            )}

            <FilterBar>
                <SearchInput value={search} onChange={pick(setSearch)} placeholder="Search name, phone, email…" />
                <SelectPill ariaLabel="Orders" value={orders} onChange={pick(setOrders)} className="sm:w-40"
                    options={[{ value: 'all', label: 'Any orders' }, { value: 'ordered', label: 'Has ordered' }, { value: 'repeat', label: 'Repeat buyers' }, { value: 'due', label: 'Money due' }, { value: 'never', label: 'Never ordered' }]} />
                <SelectPill ariaLabel="Type" value={account} onChange={pick(setAccount)} className="sm:w-40"
                    options={[{ value: 'all', label: 'Guest & account' }, { value: 'guest', label: 'Guests (by phone)' }, { value: 'account', label: 'With account' }]} />
                <SelectPill ariaLabel="Status" value={status} onChange={pick(setStatus)} className="sm:w-36"
                    options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'blocked', label: 'Blocked' }, { value: 'pending', label: 'Pending' }]} />
                <SelectPill ariaLabel="Sort" value={sort} onChange={pick(setSort)} className="sm:w-40"
                    options={[{ value: 'recent', label: 'Newest first' }, { value: 'orders', label: 'Most orders' }, { value: 'spent', label: 'Most spent' }, { value: 'last', label: 'Last ordered' }, { value: 'due', label: 'Most due' }]} />
            </FilterBar>
            <div className="-mt-1 mb-4 flex flex-wrap items-center gap-2">
                <SelectPill ariaLabel="Division" value={division} onChange={(v) => { setDivision(v); setDistrict('all'); setPage(1); }} className="sm:w-40"
                    options={[{ value: 'all', label: 'All divisions' }, ...BD_DIVISIONS.map((d) => ({ value: d.key, label: d.name }))]} />
                <SelectPill ariaLabel="District" value={district} onChange={pick(setDistrict)} className="sm:w-44" options={districtOptions} />
                <SelectPill ariaLabel="Joined how" value={joined} onChange={pick(setJoined)} className="sm:w-40"
                    options={[{ value: 'all', label: 'Joined any way' }, { value: 'order', label: 'By ordering' }, { value: 'signup', label: 'By signing up' }]} />
                <label className="flex w-full min-w-0 items-center gap-1.5 text-xs text-gray-500 sm:w-auto">Joined
                    <input type="date" aria-label="Joined from" className={`${DATE_INPUT} min-w-0 flex-1 sm:flex-none`} value={joinedFrom} max={joinedTo || undefined} onChange={(e) => pick(setJoinedFrom)(e.target.value)} />
                    to
                    <input type="date" aria-label="Joined to" className={`${DATE_INPUT} min-w-0 flex-1 sm:flex-none`} value={joinedTo} min={joinedFrom || undefined} onChange={(e) => pick(setJoinedTo)(e.target.value)} />
                </label>
                {filtered && <Btn variant="ghost" icon={<LuX size={14} />} onClick={reset}>Clear filters</Btn>}
            </div>

            <TableCard footer={<Pager page={page} totalPages={meta.totalPages} total={meta.total} pageSize={PAGE_SIZE} count={rows.length} onPage={setPage} noun="customers" />}>
                <div className="overflow-x-auto">
                    <table className={`w-full min-w-[1000px] ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
                        <thead>
                            <tr>
                                <th className={`${TH} w-12`}>#</th>
                                <th className={TH}>Customer</th>
                                <th className={TH}>Place</th>
                                <th className={`${TH} text-right`} title="Orders that stand: not cancelled, returned, refunded or on hold">Orders</th>
                                <th className={`${TH} text-right`} title="Sold orders' value, as on Analytics">Sales</th>
                                <th className={`${TH} text-right`} title="Received / still due on sold orders">Received · Due</th>
                                <th className={TH}>Last order</th>
                                <th className={TH}>Joined</th>
                                <th className={TH}>Status</th>
                                <th className={`${TH} w-12`} />
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? <SkeletonRows cols={COLS} /> : isError ? (
                                <EmptyRow colSpan={COLS}>
                                    Could not load customers. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)] underline">Try again</button>
                                </EmptyRow>
                            ) : rows.length === 0 ? (
                                <EmptyRow colSpan={COLS}>
                                    <LuUsers size={28} className="mx-auto mb-2 text-gray-300" />
                                    {filtered ? 'Nobody matches these filters.' : 'No customers yet.'}
                                </EmptyRow>
                            ) : rows.map((u, i) => {
                                const no = (page - 1) * PAGE_SIZE + i + 1;
                                const blockItem = u.status === 'blocked'
                                    ? { label: 'Unblock', icon: <LuCircleCheck size={15} />, onClick: () => handleToggleBlock(u), hidden: !canBlock(u) }
                                    : { label: 'Block', icon: <LuBan size={15} />, onClick: () => handleToggleBlock(u), danger: true, hidden: !canBlock(u) };
                                const place = [u.area && u.area !== u.city ? u.area : '', u.city].filter(Boolean).join(', ');
                                return (
                                    <tr key={u._id} className={TR}>
                                        <td className={`${TD} text-gray-400`}>{no}</td>
                                        <td className={TD}>
                                            <Link href={`/dashboard/admin/customers/${u._id}`} className="font-medium text-gray-900 hover:text-[var(--color-primary)]">{customerName(u)}</Link>
                                            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-gray-400">
                                                {u.phone || (u.guest ? '' : u.email)}
                                                {u.guest && <Badge tone="gray">Guest</Badge>}
                                                {(u.defaultDiscount || 0) > 0 && <Badge tone="orange">{u.defaultDiscount}% off</Badge>}
                                            </p>
                                        </td>
                                        <td className={`${TD} max-w-[180px] truncate text-gray-500`} title={place}>{place || <span className="text-gray-300">—</span>}</td>
                                        <td className={`${TD} text-right`}>
                                            {u.orders ? (
                                                <>
                                                    <span className={`inline-flex min-w-7 justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${u.placed >= 2 ? 'bg-violet-100 text-violet-700' : 'bg-gray-100 text-gray-700'}`}>{u.placed}</span>
                                                    <p className="mt-0.5 whitespace-nowrap text-[11px] text-gray-400">{u.delivered} delivered{u.cancelled ? ` · ${u.cancelled} cancelled` : ''}</p>
                                                </>
                                            ) : <span className="text-xs text-gray-400">None yet</span>}
                                        </td>
                                        <td className={`${TD} whitespace-nowrap text-right font-medium`}>{u.sales ? taka(u.sales) : <span className="font-normal text-gray-400">—</span>}</td>
                                        <td className={`${TD} whitespace-nowrap text-right text-xs`}>
                                            {u.sales ? <>
                                                <span className="text-emerald-700">{taka(u.received)}</span>
                                                <span className="text-gray-300"> · </span>
                                                <span className={u.due > 0 ? 'font-medium text-amber-700' : 'text-gray-400'}>{taka(u.due)}</span>
                                            </> : <span className="text-gray-400">—</span>}
                                        </td>
                                        <td className={`${TD} whitespace-nowrap text-gray-500`}>{u.lastOrderAt ? fmtDate(u.lastOrderAt) : <Badge tone="amber">Never ordered</Badge>}</td>
                                        <td className={`${TD} whitespace-nowrap`}>
                                            <span className="text-gray-500">{fmtDate(u.createdAt)}</span>
                                            <p className="text-[11px] text-gray-400">{u.joinedByOrder ? 'By ordering' : 'Signed up'}</p>
                                        </td>
                                        <td className={TD}><Badge tone={STATUS_TONE[u.status] || 'gray'}><span className="capitalize">{u.status}</span></Badge></td>
                                        <td className={`${TD} text-right`}>
                                            <RowMenu items={[
                                                { label: 'View details', icon: <LuEye size={15} />, href: `/dashboard/admin/customers/${u._id}` },
                                                { label: 'Their orders', icon: <LuShoppingCart size={15} />, href: `/dashboard/admin/orders?search=${encodeURIComponent(u.phone || u.email || '')}`, hidden: !u.orders },
                                                { label: 'Edit details & password', icon: <LuPencil size={15} />, onClick: () => setEditingUser(u), hidden: !mayEdit },
                                                { label: 'Discount', icon: <LuGift size={15} />, onClick: () => openLoyalty(u), hidden: !mayEdit },
                                                blockItem,
                                                { label: 'Delete', icon: <LuTrash2 size={15} />, onClick: () => remove(u), danger: true, hidden: !canBlock(u) },
                                            ]} />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </TableCard>

            {/* ═══ Add customer ═══ */}
            <Modal
                open={addOpen}
                onClose={() => setAddOpen(false)}
                title="Add customer"
                subtitle="For phone and walk-in buyers. They can set a password later with “Forgot password”."
                footer={<>
                    <Btn onClick={() => setAddOpen(false)}>Cancel</Btn>
                    <Btn variant="primary" onClick={handleAddCustomer} disabled={isCreatingCustomer}>{isCreatingCustomer ? 'Adding…' : 'Add customer'}</Btn>
                </>}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="First name" required>
                        <input className={INPUT} value={cForm.firstName} autoFocus onChange={(e) => setCForm({ ...cForm, firstName: e.target.value })} />
                    </Field>
                    <Field label="Last name">
                        <input className={INPUT} value={cForm.lastName} onChange={(e) => setCForm({ ...cForm, lastName: e.target.value })} />
                    </Field>
                    <Field label="Phone" required>
                        <input className={INPUT} inputMode="tel" placeholder="01XXXXXXXXX" value={cForm.phone} onChange={(e) => setCForm({ ...cForm, phone: e.target.value })} />
                    </Field>
                    <Field label="Email" hint="Optional.">
                        <input className={INPUT} type="email" value={cForm.email} onChange={(e) => setCForm({ ...cForm, email: e.target.value })} />
                    </Field>
                    <Field label="Default discount (%)" hint="Optional.">
                        <input className={INPUT} type="number" min={0} max={100} step="0.5" value={cForm.defaultDiscount} onChange={(e) => setCForm({ ...cForm, defaultDiscount: e.target.value })} />
                    </Field>
                </div>
            </Modal>

            {editingUser && <UserFormModal user={editingUser} onClose={() => setEditingUser(null)} />}

            {/* ═══ Discount ═══ */}
            <Modal
                open={!!editing}
                onClose={() => setEditing(null)}
                title="Discount"
                subtitle={editing ? `${customerName(editing)} · ${editing.phone || editing.email}` : ''}
                width="max-w-md"
                footer={<>
                    <Btn onClick={() => setEditing(null)}>Cancel</Btn>
                    <Btn variant="primary" onClick={handleSaveLoyalty} disabled={isUpdating}>{isUpdating ? 'Saving…' : 'Save'}</Btn>
                </>}
            >
                <Field label="Default discount (%)" hint="Taken off this customer's orders by default.">
                    <input className={INPUT} type="number" min={0} max={100} step="0.5" value={lForm.defaultDiscount} onChange={(e) => setLForm({ defaultDiscount: e.target.value })} />
                </Field>
            </Modal>
        </div>
    );
}
