import type { Middleware } from '@reduxjs/toolkit';
import { baseApi } from './api/baseApi';
import { setViewAs } from '@/components/admin/viewRole';

/**
 * Keeps one person's data away from the next one on the same browser: signing out, or signing
 * in as someone else, drops everything loaded from the server and the "view as" choice.
 */
export const accountMiddleware: Middleware = (api) => (next) => (action) => {
    const before = api.getState()?.auth?.user?.id;
    const result = next(action);
    const type = (action as { type?: string })?.type;
    if (before && (type === 'auth/logout' || type === 'auth/loginSuccess') && api.getState()?.auth?.user?.id !== before) {
        setViewAs(null);
        try { sessionStorage.removeItem('karmo_last_order'); } catch { /* nothing kept then */ }
        api.dispatch(baseApi.util.resetApiState());
    }
    return result;
};
