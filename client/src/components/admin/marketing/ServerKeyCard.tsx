/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

/**
 * Server-side tracking for one platform: its secret key and its switch.
 *
 * The key box is write-only. Once saved, the server only says "Key saved"; it never sends
 * the key back, so it cannot be read here or anywhere else in the browser. Typing a new key
 * replaces it; "Remove key" deletes it and switches the platform off.
 */
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useCheckTrackingConnectionMutation, useGetTrackingSettingsQuery, useUpdateTrackingSettingsMutation, type TrackingPlatform } from '@/redux/api/trackingApi';
import { Card, Field, Btn, Badge, Toggle, INPUT, cx } from '@/components/admin/ui';

const errMsg = (err: any, fallback: string) =>
    err?.data?.errorMessages?.[0]?.message || err?.data?.message || fallback;

export default function ServerKeyCard({ platform, title, description, keyLabel, keyHint, testCode = true }: {
    platform: TrackingPlatform;
    title: string;
    description?: React.ReactNode;
    keyLabel: string;
    keyHint?: React.ReactNode;
    /** Show the "test event code" box (Meta and TikTok have one; GA4 does not). */
    testCode?: boolean;
}) {
    const { data, isLoading, isError } = useGetTrackingSettingsQuery();
    const [update, { isLoading: saving }] = useUpdateTrackingSettingsMutation();
    const saved = data?.data?.[platform];
    const [check, { isLoading: checking }] = useCheckTrackingConnectionMutation();
    const [result, setResult] = useState<{ ok: boolean; message: string; detail?: string } | null>(null);
    const onCheck = async () => {
        setResult(null);
        try {
            setResult((await check(platform).unwrap()).data);
        } catch (err: any) {
            setResult({ ok: false, message: errMsg(err, 'Could not run the check') });
        }
    };

    const [key, setKey] = useState('');
    const [code, setCode] = useState<string | null>(null); // null = not touched
    const codeValue = code ?? saved?.testEventCode ?? '';
    const codeChanged = code !== null && code.trim() !== (saved?.testEventCode ?? '');
    const changed = key.trim() !== '' || codeChanged;

    /** `keepDraft`: the switch saves only itself, so a key being typed is not thrown away. */
    const send = async (body: Record<string, unknown>, ok: string, keepDraft = false) => {
        try {
            await update({ [platform]: body }).unwrap();
            if (!keepDraft) { setKey(''); setCode(null); }
            toast.success(ok);
        } catch (err: any) {
            toast.error(errMsg(err, 'Could not save'));
        }
    };

    const onSave = () => send({
        ...(key.trim() ? { key: key.trim() } : {}),
        ...(codeChanged ? { testEventCode: code!.trim() } : {}),
    }, 'Saved');

    const status = !saved ? null : saved.enabled
        ? <Badge tone="green">On</Badge>
        : saved.keySet ? <Badge tone="amber">Key saved · off</Badge> : <Badge tone="gray">Not set</Badge>;

    return (
        <Card title={<span className="inline-flex items-center gap-2">{title}{status}</span>} description={description}>
            {isError ? (
                <p className="text-sm text-red-600">Could not load these settings. Only the super admin can open them.</p>
            ) : (
                <div className="space-y-5">
                    <Toggle
                        checked={!!saved?.enabled}
                        onChange={(v) => {
                            if (saving || isLoading) return;
                            if (v && !saved?.keySet) { toast.error('Save the key first, then switch it on'); return; }
                            send({ enabled: v }, v ? 'Switched on' : 'Switched off', true);
                        }}
                        label="Send events from the server"
                    />

                    {platform === 'meta' && saved && (
                        <div>
                            <Toggle
                                checked={!!saved.deskOrders}
                                onChange={(v) => {
                                    if (saving || isLoading) return;
                                    send({ deskOrders: v }, v ? 'Desk orders will be sent to Meta' : 'Desk orders switched off', true);
                                }}
                                label="Also send orders taken at the desk (phone, Messenger, WhatsApp)"
                            />
                            <p className="mt-1 text-xs text-gray-500">Meta matches each one to its ads by the customer&apos;s phone number, sent as a scrambled code. Ask the owner before switching it on: these customers did not order on the website.</p>
                        </div>
                    )}

                    <Field
                        label={<span className="inline-flex items-center gap-2">{keyLabel}{saved?.keySet && <Badge tone="green">Key saved</Badge>}</span>}
                        hint={<>{keyHint}{keyHint ? ' · ' : ''}The key is kept on the server only and cannot be viewed again after saving.</>}
                    >
                        <input
                            type="password"
                            value={key}
                            onChange={(e) => setKey(e.target.value)}
                            placeholder={saved?.keySet ? 'Paste a new key to replace the saved one' : 'Paste the key'}
                            disabled={isLoading || saving}
                            className={cx(INPUT, 'font-mono')}
                            spellCheck={false}
                            autoComplete="new-password"
                            data-1p-ignore
                            data-lpignore="true"
                        />
                    </Field>

                    {testCode && (
                        <Field label="Test event code (only while testing)" hint="Events sent with it still count in reports. Clear it when testing is done.">
                            <input
                                value={codeValue}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="TEST12345"
                                disabled={isLoading || saving}
                                className={cx(INPUT, 'font-mono')}
                                spellCheck={false}
                                autoComplete="off"
                            />
                        </Field>
                    )}

                    {result && (
                        <div className={cx('rounded-md border p-3 text-sm', result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700')}>
                            <b>{result.ok ? 'Working.' : 'Not working.'}</b> {result.message}
                            {result.detail && <div className="mt-1 break-all font-mono text-xs opacity-80">{result.detail}</div>}
                        </div>
                    )}
                </div>
            )}

            {!isError && <div className="mt-6 flex items-center justify-between gap-2 border-t border-gray-100 pt-4">
                <div className="flex gap-2">
                    {saved?.keySet && (
                        <Btn onClick={onCheck} disabled={checking || saving || changed} title={changed ? 'Save first, then test' : 'Checks the saved ID and key with the platform'}>
                            {checking ? 'Testing…' : 'Test connection'}
                        </Btn>
                    )}
                    {saved?.keySet && (
                        <Btn
                            onClick={() => { if (window.confirm(`Remove the saved ${keyLabel}? Server-side tracking for this platform stops.`)) send({ clearKey: true }, 'Key removed'); }}
                            disabled={saving}
                        >
                            Remove key
                        </Btn>
                    )}
                </div>
                <div className="flex gap-2">
                    {changed && <Btn onClick={() => { setKey(''); setCode(null); }} disabled={saving}>Discard</Btn>}
                    <Btn variant="primary" onClick={onSave} disabled={!changed || saving}>{saving ? 'Saving…' : 'Save'}</Btn>
                </div>
            </div>}
        </Card>
    );
}
