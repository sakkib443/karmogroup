"use client";

/**
 * Passwords an admin gives to staff: the field with show / hide and "Make a password",
 * and the hand-over card shown once afterwards with the sign-in details to copy.
 */
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { LuCheck, LuCopy, LuEye, LuEyeOff, LuWandSparkles } from 'react-icons/lu';
import { INPUT, cx } from '@/components/admin/ui';

// No 0/O, 1/l/I: these are often read out over the phone.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** A strong password that is easy to read out, e.g. "Kp7m-Wq4x-9TdR". */
export function makePassword(): string {
    for (; ;) {
        const out: string[] = [];
        while (out.length < 12) {
            const [b] = crypto.getRandomValues(new Uint8Array(1));
            // Throw away the uneven tail so every letter is equally likely.
            if (b < 256 - (256 % LETTERS.length)) out.push(LETTERS[b % LETTERS.length]);
        }
        const s = out.join('');
        if (/[A-Z]/.test(s) && /[a-z]/.test(s) && /\d/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
    }
}

/** Copy to the clipboard; also works where the clipboard API is off (plain http). */
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const t = document.createElement('textarea');
        t.value = text;
        t.style.position = 'fixed';
        t.style.opacity = '0';
        document.body.appendChild(t);
        t.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { /* reported below */ }
        t.remove();
        return ok;
    }
}

export function PasswordInput({ id, value, onChange, autoFocus, invalid }: {
    id?: string; value: string; onChange: (v: string) => void; autoFocus?: boolean; invalid?: boolean;
}) {
    const [show, setShow] = useState(false);
    const make = async () => {
        const p = makePassword();
        onChange(p);
        setShow(true);
        toast.success(await copyText(p) ? 'Password made and copied' : 'Password made');
    };
    return (
        <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
                <input id={id} className={cx(INPUT, '!rounded-md pr-10', show && value && 'font-mono', invalid && '!border-red-300')} type={show ? 'text' : 'password'}
                    autoComplete="new-password" spellCheck={false} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-gray-400 hover:text-gray-700">
                    {show ? <LuEyeOff size={16} /> : <LuEye size={16} />}
                </button>
            </div>
            <button type="button" onClick={make} className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <LuWandSparkles size={15} /> Make a password
            </button>
        </div>
    );
}

/** The email and password to hand over. The password cannot be seen again after this. */
export function HandOver({ email, password, onCopied }: { email: string; password: string; onCopied?: () => void }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        const site = window.location.origin;
        if (await copyText(`Karmo admin sign-in\n${site}/login\nEmail: ${email}\nPassword: ${password}`)) {
            setCopied(true);
            onCopied?.();
        } else toast.error('Could not copy. Select the text and copy it by hand.');
    };
    return (
        <div className="rounded-md border border-gray-200 bg-gray-50/80 p-4">
            <dl className="grid grid-cols-[5.5rem_1fr] gap-y-2 text-sm">
                <dt className="text-gray-500">Email</dt><dd className="select-all break-all font-medium text-gray-900">{email}</dd>
                <dt className="text-gray-500">Password</dt><dd className="select-all break-all font-mono font-medium text-gray-900">{password}</dd>
            </dl>
            <button type="button" onClick={copy}
                className={cx('mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border text-sm font-semibold transition',
                    copied ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50')}>
                {copied ? <><LuCheck size={15} /> Copied</> : <><LuCopy size={15} /> Copy sign-in details</>}
            </button>
            <p className="mt-2 text-xs text-gray-500">Give these to the person now. The password is not shown again.</p>
        </div>
    );
}
