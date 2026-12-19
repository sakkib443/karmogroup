/**
 * Shared by the checkout, the payment result pages and "my orders".
 *
 * Branding only. WHICH methods appear and HOW each one takes money is decided by the
 * server (GET /payments/methods), never guessed here.
 */
export type PayMode = 'gateway' | 'manual' | 'cod';

export interface PayMethod {
    id: string;
    label: string;
    mode: PayMode;
    /** false on a gateway = no keys yet, the customer sees the demo screen. */
    live: boolean;
    /** true = the gateway's own test mode, no real money either. */
    sandbox?: boolean;
    number?: string;
    accountType?: string;
}

export const BRAND: Record<string, { name: string; color: string; short: string }> = {
    bkash:      { name: 'bKash',            color: '#E2136E', short: 'bK' },
    nagad:      { name: 'Nagad',            color: '#EC1C24', short: 'N' },
    rocket:     { name: 'Rocket',           color: '#8C3494', short: 'R' },
    sslcommerz: { name: 'SSLCommerz',       color: '#1F6FEB', short: '' },
    cod:        { name: 'Cash on Delivery', color: '#16a34a', short: '' },
};

export const brandOf = (id?: string) =>
    BRAND[id || ''] || { name: id ? id.toUpperCase() : 'Online payment', color: '#64748b', short: '' };

/** "Demo" / "Test mode" next to a gateway that does not take real money; '' when it does. */
export const gatewayTag = (m: PayMethod): string =>
    m.mode !== 'gateway' ? '' : !m.live ? 'Demo' : m.sandbox ? 'Test mode' : '';

/** An order in one of these can no longer be paid. */
export const CLOSED_ORDER = ['cancelled', 'returned', 'refunded'];

/** crypto.randomUUID only exists on https and localhost; a phone on the LAN needs the long way. */
export const newKey = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
};

/** A random id for this browser, used only by the fake-order check. */
export const deviceId = (): string | undefined => {
    try {
        let id = localStorage.getItem('karmo_device');
        if (!id) {
            id = newKey();
            localStorage.setItem('karmo_device', id);
        }
        return id;
    } catch {
        return undefined;
    }
};

const ATTEMPT_KEY = 'karmo_checkout_attempt';

/**
 * One key per checkout attempt: the same bag and address give the same key, also after a
 * refresh or a lost reply, so pressing "Place order" again returns the same order.
 */
export const checkoutKeyFor = (signature: string): string => {
    try {
        const saved = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) || 'null');
        if (saved?.signature === signature && saved.key) return saved.key;
        const key = newKey();
        sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ signature, key }));
        return key;
    } catch {
        return newKey();
    }
};

export const endCheckoutAttempt = () => {
    try { sessionStorage.removeItem(ATTEMPT_KEY); } catch { /* nothing to clear */ }
};

/** Set by the checkout when it opened an account, so the page after the gateway can say so. */
export const NEW_ACCOUNT_FLAG = 'karmo_new_account';
