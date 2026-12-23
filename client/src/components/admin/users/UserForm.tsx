/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Adding and managing accounts — shared by Users, Customers and a person's page.
 * The super admin manages everyone; an admin manages customers and the staff below
 * admin (access.ts → assignableRoles). The server checks the same in user.service.ts.
 * On the Staff pages (`staffOnly`) the password has its own dialog (staff/PasswordDialog),
 * and a new person's sign-in details are shown once to hand over.
 */
import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { LuCheck, LuUserRound } from 'react-icons/lu';
import { RootState } from '@/redux/store';
import { useCreateUserMutation, useUpdateUserMutation, useDeleteUserMutation } from '@/redux/api/userApi';
import { ROLE_HINT, ROLE_LABEL, assignableRoles, type StaffRole } from '@/components/admin/access';
import { Btn, Modal, Field, INPUT, Toggle, cx, type Tone } from '@/components/admin/ui';
import { FLAT, ROLE_ICON } from '@/components/admin/staff/shared';
import { HandOver, PasswordInput } from '@/components/admin/staff/password';

export const STATUS_TONE: Record<string, Tone> = { active: 'green', blocked: 'red', pending: 'amber' };
export const ROLE_TONE: Record<string, Tone> = {
    superadmin: 'rose', admin: 'purple', manager: 'indigo', online_sales: 'blue', agency: 'orange', factory: 'teal', accounts: 'green', hr: 'amber', user: 'gray',
};
export const DIVISIONS = [
    { key: 'foam', label: 'Foam' },
    { key: 'mattress', label: 'Mattress' },
    { key: 'fiber_pillow', label: 'Fiber Pillow' },
    { key: 'hometex', label: 'Hometex' },
    { key: 'chemicals', label: 'Chemicals' },
];

/** "Foam, Mattress", or "All divisions" when none is picked. */
export const divisionsText = (keys?: string[]) =>
    (keys?.length ? keys.map((d) => DIVISIONS.find((x) => x.key === d)?.label || d).join(', ') : 'All divisions');

export const fullNameOf = (u: any) =>
    `${u?.firstName || ''} ${u?.lastName || ''}`.replace(/\s\.$/, '').trim() || u?.email || '—';

export const errMsg = (err: any, fallback: string) =>
    err?.data?.errorMessages?.[0]?.message || err?.data?.message || fallback;

const roleHint = (r: string) => (r === 'user' ? 'Shops on the website. No access to this dashboard.' : ROLE_HINT[r as StaffRole]);

type Form = {
    role: string; firstName: string; lastName: string; email: string; phone: string; password: string;
    divisions: string[]; status: string; isEmailVerified: boolean; loyaltyPoints: string; defaultDiscount: string;
};

const fromUser = (u: any, fallbackRole: string): Form => ({
    role: u?.role || fallbackRole,
    firstName: u?.firstName || '',
    lastName: u?.lastName && u.lastName !== '.' ? u.lastName : '',
    email: u?.email || '',
    phone: u?.phone || '',
    password: '',
    divisions: u?.divisions || [],
    status: u?.status || 'active',
    isEmailVerified: u?.isEmailVerified ?? true,
    loyaltyPoints: String(u?.loyaltyPoints ?? 0),
    defaultDiscount: String(u?.defaultDiscount ?? 0),
});

const BOX = cx(INPUT, '!rounded-md');

/** A titled group of buttons. Not a <label>: a click on its text must not press the first button. */
function Group({ label, required, hint, error, children }: { label: string; required?: boolean; hint?: React.ReactNode; error?: string; children: React.ReactNode }) {
    return (
        <div role="group" aria-label={label} className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium text-gray-700">{label}{required && <span className="text-red-500"> *</span>}</p>
            {children}
            {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
        </div>
    );
}

/** One job to pick: icon, name and what that person can do. */
function RoleCard({ role, on, disabled, onPick }: { role: string; on: boolean; disabled?: boolean; onPick: () => void }) {
    const Icon = ROLE_ICON[role as StaffRole] || LuUserRound;
    return (
        <button type="button" aria-pressed={on} disabled={disabled} onClick={onPick}
            className={cx('flex items-start gap-2.5 rounded-md border p-3 text-left transition disabled:cursor-default',
                on ? 'border-[var(--color-primary)] bg-[rgba(var(--color-primary-rgb),0.04)]' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60')}>
            <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-md', on ? 'bg-[var(--color-primary)] text-white' : 'bg-gray-100 text-gray-600')}><Icon size={16} /></span>
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">{ROLE_LABEL[role] || role}</span>
                <span className="mt-0.5 block text-xs leading-snug text-gray-500">{roleHint(role)}</span>
            </span>
            {on && <LuCheck size={16} className="mt-0.5 shrink-0 text-[var(--color-primary)]" />}
        </button>
    );
}

/**
 * Add an account (no `user`) or change one (`user`): name, email, phone, role, divisions,
 * status and a new password. Mount it only while open so it starts from the person's data.
 */
export function UserFormModal({ user, defaultRole = 'user', staffOnly = false, onClose, onSaved }: {
    user?: any; defaultRole?: string; onClose: () => void; onSaved?: (u: any) => void;
    /** On the Staff pages: staff roles only, never "Customer". */
    staffOnly?: boolean;
}) {
    const me = useSelector((s: RootState) => s.auth.user);
    const canGive = assignableRoles(me?.role).filter((r) => !staffOnly || r !== 'user');
    const isEdit = !!user;
    const isSelf = isEdit && user._id === me?.id;
    // A manager may change a customer's details and password only — not the role or status.
    const detailsOnly = me?.role === 'manager' && !isSelf;
    // A new staff member starts with no job picked, so nobody becomes a super admin by default.
    const [form, setForm] = useState<Form>(() => fromUser(user, canGive.includes(defaultRole) ? defaultRole : staffOnly ? '' : canGive[0] || 'user'));
    const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
    /** Set once a new staff member is made: the details to hand over. */
    const [made, setMade] = useState<{ name: string; email: string; password: string } | null>(null);
    const [copied, setCopied] = useState(false);
    const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
    const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
    const busy = isCreating || isUpdating;
    const askPassword = !(staffOnly && isEdit);

    const set = <K extends keyof Form>(k: K, v: Form[K]) => {
        setForm((f) => ({ ...f, [k]: v }));
        setErrors((e) => ({ ...e, [k]: undefined }));
    };
    const toggleDivision = (key: string) =>
        set('divisions', form.divisions.includes(key) ? form.divisions.filter((d) => d !== key) : [...form.divisions, key]);

    // Your own role and status stay as they are, so nobody locks themselves out.
    const roleChoices = isSelf ? [form.role] : canGive;

    const save = async (ev: React.FormEvent) => {
        ev.preventDefault();
        if (busy) return;
        const isCustomer = form.role === 'user';
        const discount = Number(form.defaultDiscount || 0);
        const wrong: typeof errors = {};
        if (!form.role) wrong.role = 'Choose what this person does.';
        if (!form.firstName.trim()) wrong.firstName = 'Write the first name.';
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) wrong.email = form.email.trim() ? 'This does not look like an email.' : 'Write the email.';
        if (!isEdit && !form.password) wrong.password = 'Set a password.';
        else if (form.password && form.password.length < 6) wrong.password = 'At least 6 characters.';
        if (isCustomer && !(discount >= 0 && discount <= 100)) wrong.defaultDiscount = 'Between 0 and 100.';
        setErrors(wrong);
        const first = Object.values(wrong)[0];
        if (first) { toast.error(first); return; }

        try {
            if (isEdit) {
                const body: any = {
                    id: user._id,
                    firstName: form.firstName.trim(),
                    lastName: form.lastName.trim(),
                    email: form.email.trim(),
                    phone: form.phone.trim(),
                };
                // The staff list does not carry this flag, so it is not sent from there.
                if (!staffOnly) body.isEmailVerified = form.isEmailVerified;
                if (!isSelf && !detailsOnly) { body.role = form.role; body.status = form.status; }
                if (form.role === 'factory') body.divisions = form.divisions;
                if (isCustomer) body.defaultDiscount = discount;
                if (form.password) body.password = form.password;
                const res: any = await updateUser(body).unwrap();
                toast.success(form.password ? 'Saved — new password set' : 'Saved');
                onSaved?.(res?.data);
            } else {
                const res: any = await createUser({
                    firstName: form.firstName.trim(),
                    lastName: form.lastName.trim() || undefined,
                    email: form.email.trim(),
                    phone: form.phone.trim() || undefined,
                    password: form.password,
                    role: form.role,
                    divisions: form.role === 'factory' ? form.divisions : undefined,
                    status: form.status,
                }).unwrap();
                toast.success(`${ROLE_LABEL[form.role] || 'Account'} created`);
                onSaved?.(res?.data);
                if (staffOnly) {
                    setMade({ name: `${form.firstName} ${form.lastName}`.trim(), email: res?.data?.email || form.email.trim().toLowerCase(), password: form.password });
                    return;
                }
            }
            onClose();
        } catch (err: any) {
            toast.error(errMsg(err, isEdit ? 'Could not save the changes' : 'Could not create the account'));
        }
    };

    if (made) {
        const leave = () => {
            if (copied || window.confirm('The password is not shown again. Close without copying it?')) onClose();
        };
        return (
            <Modal open onClose={leave} title={`${made.name} is added`} subtitle={`${ROLE_LABEL[form.role] || 'Staff'} · can sign in now`} width="max-w-md !rounded-md"
                footer={<Btn variant="primary" className={FLAT} onClick={leave}>Done</Btn>}>
                <HandOver email={made.email} password={made.password} onCopied={() => setCopied(true)} />
            </Modal>
        );
    }

    return (
        <Modal
            open
            onClose={onClose}
            title={isEdit ? `Edit ${fullNameOf(user)}` : staffOnly ? 'Add staff' : 'Add user'}
            subtitle={isEdit ? (staffOnly ? 'Their details, job and access.' : roleHint(form.role)) : staffOnly ? 'Pick the job, then write their details.' : roleHint(form.role)}
            width="max-w-2xl !rounded-md"
            footer={<>
                <Btn className={FLAT} onClick={onClose}>Cancel</Btn>
                <Btn variant="primary" className={FLAT} type="submit" form="user-form" disabled={busy}>
                    {busy ? 'Saving…' : isEdit ? 'Save changes' : staffOnly ? 'Add staff' : `Create ${ROLE_LABEL[form.role] || 'account'}`}
                </Btn>
            </>}
        >
            <form id="user-form" onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
                {!detailsOnly && <Group label={staffOnly ? 'Job' : 'Role'} required error={errors.role} hint={isSelf ? 'You cannot change your own role.' : undefined}>
                    <div className="grid gap-2 sm:grid-cols-2">
                        {roleChoices.map((r) => <RoleCard key={r} role={r} on={form.role === r} disabled={isSelf} onPick={() => set('role', r)} />)}
                    </div>
                </Group>}

                {form.role === 'factory' && (
                    <Group label="Divisions" hint="Which factories this person works in. None picked means all divisions.">
                        <div className="flex flex-wrap gap-2">
                            {DIVISIONS.map((d) => {
                                const on = form.divisions.includes(d.key);
                                return (
                                    <button key={d.key} type="button" aria-pressed={on} onClick={() => toggleDivision(d.key)}
                                        className={cx('inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm transition',
                                            on ? 'border-teal-500 bg-teal-50 font-medium text-teal-800' : 'border-gray-200 text-gray-600 hover:bg-gray-50')}>
                                        {on && <LuCheck size={14} />}{d.label}
                                    </button>
                                );
                            })}
                        </div>
                    </Group>
                )}

                <Field label="First name" required error={errors.firstName}>
                    <input className={BOX} value={form.firstName} autoFocus={!isEdit && !staffOnly} onChange={(e) => set('firstName', e.target.value)} />
                </Field>
                <Field label="Last name">
                    <input className={BOX} value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
                </Field>
                <Field label="Phone">
                    <input className={BOX} inputMode="tel" placeholder="01XXXXXXXXX" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                </Field>
                <Field label="Email" required error={errors.email} hint="They sign in with this.">
                    <input className={BOX} type="email" autoComplete="off" value={form.email} onChange={(e) => set('email', e.target.value)} />
                </Field>

                {askPassword && (
                    <div className="sm:col-span-2">
                        <label htmlFor="user-form-password" className="mb-1.5 block text-sm font-medium text-gray-700">
                            {isEdit ? 'New password' : 'Password'}{!isEdit && <span className="text-red-500"> *</span>}
                        </label>
                        <PasswordInput id="user-form-password" value={form.password} onChange={(v) => set('password', v)} invalid={!!errors.password} />
                        <p className={cx('mt-1 text-xs', errors.password ? 'text-red-600' : 'text-gray-500')}>
                            {errors.password || (isEdit ? 'Leave empty to keep the current password.' : 'At least 6 characters.')}
                        </p>
                        {!staffOnly && form.email.trim().length >= 6 && (
                            <button type="button" onClick={() => set('password', form.email.trim())} className="mt-1 text-xs font-medium text-[var(--color-primary)] hover:underline">
                                Use the email as password
                            </button>
                        )}
                    </div>
                )}

                {/* Loyalty points are hidden — the shop does not use them (the field stays on the account). */}
                {form.role === 'user' && (
                    <Field label="Default discount (%)" error={errors.defaultDiscount}>
                        <input className={BOX} type="number" min={0} max={100} step="0.5" value={form.defaultDiscount} onChange={(e) => set('defaultDiscount', e.target.value)} />
                    </Field>
                )}

                {!isSelf && !detailsOnly && (isEdit || !staffOnly) && (
                    <Group label="Status" hint="A blocked account is signed out at once and cannot sign in.">
                        <div className="grid grid-cols-2 gap-2 sm:w-72">
                            {[{ v: 'active', t: 'Active' }, { v: 'blocked', t: 'Blocked' }].map((s) => (
                                <button key={s.v} type="button" aria-pressed={form.status === s.v} onClick={() => set('status', s.v)}
                                    className={cx('h-9 rounded-md border px-3 text-sm transition',
                                        form.status === s.v
                                            ? s.v === 'blocked' ? 'border-red-300 bg-red-50 font-semibold text-red-700' : 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-700'
                                            : 'border-gray-200 text-gray-700 hover:bg-gray-50')}>
                                    {s.t}
                                </button>
                            ))}
                        </div>
                    </Group>
                )}
                {isEdit && !staffOnly && (
                    <div className="sm:col-span-2">
                        <Toggle checked={form.isEmailVerified} onChange={(v) => set('isEmailVerified', v)} label="Email verified" />
                    </div>
                )}
                {isEdit && staffOnly && (
                    <p className="text-xs text-gray-500 sm:col-span-2">{isSelf ? 'Change your own password in My profile.' : 'The password has its own button beside Edit.'}</p>
                )}
            </form>
        </Modal>
    );
}

/** Block / unblock and delete, with the questions asked first. */
export function useUserActions() {
    const [updateUser] = useUpdateUserMutation();
    const [deleteUser] = useDeleteUserMutation();

    const toggleBlock = async (u: any) => {
        const next = u.status === 'blocked' ? 'active' : 'blocked';
        const name = fullNameOf(u);
        const ask = next === 'blocked'
            ? `Block ${name}? They are signed out at once and cannot sign in until unblocked.`
            : `Unblock ${name}? They can sign in again.`;
        if (!window.confirm(ask)) return false;
        try {
            await updateUser({ id: u._id, status: next }).unwrap();
            toast.success(next === 'blocked' ? `${name} blocked` : `${name} unblocked`);
            return true;
        } catch (err: any) {
            toast.error(errMsg(err, 'Could not change the status'));
            return false;
        }
    };

    const remove = async (u: any) => {
        const name = fullNameOf(u);
        if (!window.confirm(`Delete ${name} (${u.email})?\n\nThey are signed out at once and can no longer sign in. Their orders stay on record. The same email can be used for a new account later.`)) return false;
        try {
            await deleteUser(u._id).unwrap();
            toast.success(`${name} deleted`);
            return true;
        } catch (err: any) {
            toast.error(errMsg(err, 'Could not delete the account'));
            return false;
        }
    };

    return { toggleBlock, remove };
}
