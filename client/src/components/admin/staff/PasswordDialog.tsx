"use client";

/**
 * Set a new password for one staff member. The server signs them out on every device when
 * it changes (user.model.ts → passwordChangedAt). Shown only to those who may manage the
 * person (access.ts → canManageUser); the server checks again.
 */
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { LuInfo } from 'react-icons/lu';
import { useUpdateUserMutation } from '@/redux/api/userApi';
import { errMsg } from '@/components/admin/users/UserForm';
import { Btn, Modal } from '@/components/admin/ui';
import { HandOver, PasswordInput } from './password';
import { FLAT } from './shared';

export default function PasswordDialog({ user, onClose }: { user: { _id: string; name: string; email: string }; onClose: () => void }) {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);
    const [updateUser, { isLoading }] = useUpdateUserMutation();

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isLoading) return;
        if (password.length < 6) { setError('At least 6 characters.'); return; }
        try {
            await updateUser({ id: user._id, password }).unwrap();
            toast.success('New password set');
            setDone(true);
        } catch (err) {
            setError(errMsg(err, 'Could not set the password. Try again.'));
        }
    };

    if (done) {
        return (
            <Modal open onClose={onClose} title="New password set" subtitle={`${user.name} is signed out everywhere and signs in with this from now on.`} width="max-w-md !rounded-md"
                footer={<Btn variant="primary" className={FLAT} onClick={onClose}>Done</Btn>}>
                <HandOver email={user.email} password={password} />
            </Modal>
        );
    }
    return (
        <Modal open onClose={onClose} title="Change password" subtitle={`${user.name} · ${user.email}`} width="max-w-md !rounded-md"
            footer={<>
                <Btn className={FLAT} onClick={onClose}>Cancel</Btn>
                <Btn variant="primary" className={FLAT} type="submit" form="staff-password" disabled={isLoading || !password}>{isLoading ? 'Saving…' : 'Set new password'}</Btn>
            </>}>
            <form id="staff-password" onSubmit={save} noValidate>
                <label htmlFor="staff-new-password" className="mb-1.5 block text-sm font-medium text-gray-700">New password</label>
                <PasswordInput id="staff-new-password" value={password} autoFocus invalid={!!error} onChange={(v) => { setPassword(v); setError(''); }} />
                <p className={error ? 'mt-1 text-xs text-red-600' : 'mt-1 text-xs text-gray-500'}>{error || 'At least 6 characters.'}</p>
                <p className="mt-4 flex gap-2 rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                    <LuInfo size={14} className="mt-px shrink-0" />
                    They are signed out on every phone and computer at once, and must sign in again with the new password.
                </p>
            </form>
        </Modal>
    );
}
