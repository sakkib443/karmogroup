"use client";

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import {
    useGetShippingSettingsQuery,
    useUpdateShippingSettingsMutation,
    type ShippingSettings,
} from '@/redux/api/shippingApi';
import { Btn, Card, Field, taka } from '@/components/admin/ui';
import { CardSkeleton, Note, SaveRow, UnitInput } from './parts';
import { apiError, bpsToPercentText, parseMoney, parsePercentToBps } from './helpers';

const DEFAULT_COD_BPS = 100; // mirrors DEFAULT_COD_CHARGE_BPS on the server (1%)
const EXAMPLE_PARCEL = 1000; // ৳ collected, for the worked example under the rate

/**
 * Settings → Business: the courier COD charge and the customer delivery charge.
 * Both cards read and write the shipping-settings singleton. This is the only place
 * the delivery charges are set — there is no separate Shipping page any more.
 */
export default function BusinessSettings() {
    const { data: settings, isLoading, isFetching, isError, refetch } = useGetShippingSettingsQuery();

    if (isLoading) {
        return (
            <div className="grid items-start gap-5 lg:grid-cols-2">
                <CardSkeleton lines={2} />
                <CardSkeleton lines={3} />
            </div>
        );
    }
    if (isError || !settings) {
        return (
            <Card title="Couldn't load business settings" description="The delivery and COD charges could not be fetched from the server.">
                <Btn onClick={() => refetch()}>Try again</Btn>
            </Card>
        );
    }

    const codBps = settings.codChargeBps ?? DEFAULT_COD_BPS;
    // Each card is keyed on the server values it edits: when fresh values arrive
    // (after its own save, or a save from another tab) it resets its
    // draft, while unsaved edits in the other card are left alone.
    const deliveryKey = [
        settings.fixedInsideDhakaRate, settings.fixedOutsideDhakaRate, settings.fixedChargeEnabled,
    ].join('|');

    return (
        <div className="grid items-start gap-5 lg:grid-cols-2">
            <CodChargeCard key={`cod-${codBps}`} savedBps={codBps} insideRate={settings.fixedInsideDhakaRate ?? 200} syncing={isFetching} />
            <DeliveryChargeCard key={deliveryKey} settings={settings} syncing={isFetching} />
        </div>
    );
}

/* ─── Courier COD handling charge ─────────────────────────── */

function CodChargeCard({ savedBps, insideRate, syncing }: { savedBps: number; insideRate: number; syncing: boolean }) {
    const [save, { isLoading: saving }] = useUpdateShippingSettingsMutation();
    const [draft, setDraft] = useState<string | null>(null);

    const text = draft ?? bpsToPercentText(savedBps);
    const parsed = parsePercentToBps(text);
    const bps = parsed.value;
    const changed = bps !== undefined && bps !== savedBps;
    const dirty = draft !== null && (changed || !!parsed.error);

    // Worked example: what the courier keeps on a typical Inside-Dhaka COD parcel.
    const exampleBps = bps ?? savedBps;
    const exampleDelivery = Math.min(insideRate || 0, EXAMPLE_PARCEL);
    const exampleCharge = ((EXAMPLE_PARCEL - exampleDelivery) * exampleBps) / 10000;

    const onSave = async () => {
        if (bps === undefined) return;
        try {
            await save({ codChargeBps: bps }).unwrap();
            toast.success(`COD charge set to ${bpsToPercentText(bps)}%`);
        } catch (err) {
            toast.error(apiError(err, 'Could not save the COD charge'));
        }
    };

    return (
        <Card
            title="Courier COD handling charge"
            description="What Steadfast keeps for collecting cash on delivery, applied to a parcel's collected amount minus its delivery charge."
        >
            <Field label="Rate (%)" error={parsed.error}>
                <div className="flex flex-wrap items-center gap-3">
                    <UnitInput
                        unit="%"
                        unitSide="right"
                        className="w-32"
                        value={text}
                        invalid={!!parsed.error}
                        onChange={setDraft}
                        aria-label="COD charge rate in percent"
                    />
                    {bps !== undefined && (
                        <span className="text-sm text-gray-500">
                            = {bps.toLocaleString('en-IN')} basis {bps === 1 ? 'point' : 'points'}
                        </span>
                    )}
                </div>
            </Field>

            {bps !== undefined && (
                <p className="mt-3 text-xs text-gray-500">
                    Example: on a {taka(EXAMPLE_PARCEL)} COD parcel with a {taka(exampleDelivery)} delivery charge,
                    the courier keeps <span className="font-medium text-gray-700">{taka(exampleCharge, 2)}</span>.
                </p>
            )}

            <Note className="mt-4">
                Applies to parcels booked with the courier from now on. Parcels already booked keep the rate they
                were booked at, so their payouts don&apos;t change.
            </Note>

            <SaveRow
                canSave={changed && !syncing}
                dirty={dirty}
                saving={saving}
                onSave={onSave}
                onDiscard={() => setDraft(null)}
                note={changed ? `Currently ${bpsToPercentText(savedBps)}%` : undefined}
            />
        </Card>
    );
}

/* ─── Delivery charge ─────────────────────────────────────── */

type DeliveryDraft = { inside?: string; outside?: string };

/** One fixed charge per order, by the customer's district. */
function DeliveryChargeCard({ settings, syncing }: { settings: ShippingSettings; syncing: boolean }) {
    const [save, { isLoading: saving }] = useUpdateShippingSettingsMutation();
    const [draft, setDraft] = useState<DeliveryDraft>({});

    const savedInside = settings.fixedInsideDhakaRate ?? 200;
    const savedOutside = settings.fixedOutsideDhakaRate ?? 500;
    const on = settings.fixedChargeEnabled !== false;
    const insideText = draft.inside ?? String(savedInside);
    const outsideText = draft.outside ?? String(savedOutside);
    const inside = parseMoney(insideText);
    const outside = parseMoney(outsideText);

    // Only send what changed, so a save here never overwrites a value someone
    // else just saved from another tab.
    const patch: Partial<ShippingSettings> = {};
    if (inside.value !== undefined && inside.value !== savedInside) patch.fixedInsideDhakaRate = inside.value;
    if (outside.value !== undefined && outside.value !== savedOutside) patch.fixedOutsideDhakaRate = outside.value;
    if (!on) patch.fixedChargeEnabled = true;

    const hasError = !!(inside.error || outside.error);
    const changed = Object.keys(patch).length > 0;
    const dirty = Object.keys(draft).length > 0 && (changed || hasError);

    const onSave = async () => {
        try {
            await save(patch).unwrap();
            toast.success('Delivery charge saved');
        } catch (err) {
            toast.error(apiError(err, 'Could not save the delivery charge'));
        }
    };

    return (
        <Card
            title="Delivery charge"
            description="One fixed charge per order. The customer's district decides which one, by itself."
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Inside Dhaka" error={inside.error}>
                    <UnitInput unit="৳" aria-label="Delivery charge inside Dhaka" value={insideText} invalid={!!inside.error}
                        onChange={(v) => setDraft((d) => ({ ...d, inside: v }))} />
                </Field>
                <Field label="Outside Dhaka" error={outside.error}>
                    <UnitInput unit="৳" aria-label="Delivery charge outside Dhaka" value={outsideText} invalid={!!outside.error}
                        onChange={(v) => setDraft((d) => ({ ...d, outside: v }))} />
                </Field>
            </div>

            <Note className="mt-4">
                {on
                    ? 'Every order pays this, whatever its amount. Only a free-delivery coupon or a product marked free delivery makes it ৳0.'
                    : 'The fixed charge is off now and orders are charged by weight. Save to switch the fixed charge on.'}
            </Note>

            <SaveRow
                canSave={changed && !hasError && !syncing}
                dirty={dirty}
                saving={saving}
                onSave={onSave}
                onDiscard={() => setDraft({})}
            />
        </Card>
    );
}
