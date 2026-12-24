/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
"use client";

import React, { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { store } from './store';
import { hydrateCart } from './slices/cartSlice';
import { hydrateWishlist } from './slices/wishlistSlice';
import { useGetMeQuery } from './api/userApi';
import { useAppDispatch, useAppSelector } from './hooks';
import { loginSuccess, logout } from './slices/authSlice';

/** Whose token this is, read from the token itself. */
const ownerOf = (token: string): string | null => {
    try {
        return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).userId || null;
    } catch {
        return null;
    }
};

interface ReduxProviderProps {
    children: React.ReactNode;
}

/**
 * Rehydrate the auth slice on app load. Only the JWT is persisted (localStorage
 * 'token'); the `auth.user` slice is in-memory, so a page refresh would otherwise
 * leave a logged-in user looking logged out (Header shows "Login", greeting shows
 * "User") even though their token is valid. Here we re-fetch the current user from
 * the token and repopulate the slice, mapping firstName/lastName → name exactly like
 * the login/register pages do.
 */
function AuthHydrator() {
    const dispatch = useAppDispatch();
    const user = useAppSelector((s) => s.auth.user);
    const [token, setToken] = useState<string | null>(null);

    // localStorage is client-only — read it after mount.
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const storedToken = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');
            setToken(storedToken);

            if (storedToken && storedUser && !user) {
                try {
                    const parsedUser = JSON.parse(storedUser);
                    // Another project run on the same localhost port leaves its own "user" here.
                    // Drop anything that is not one of ours; the token check below decides the rest.
                    if (parsedUser?.id && parsedUser.email && parsedUser.role) {
                        dispatch(loginSuccess({ user: parsedUser, token: storedToken }));
                    } else {
                        localStorage.removeItem('user');
                    }
                } catch {
                    localStorage.removeItem('user');
                }
            }
        }
    }, [user, dispatch]);

    // Fetch fresh user profile when token exists (always keep profile updated)
    // Never right after signing out: with no token the server refuses, and that refusal would
    // be waiting for the next person who signs in and throw them out.
    const signedIn = !!token && !!localStorage.getItem('token');
    const { data, error } = useGetMeQuery(undefined, { skip: !signedIn });

    useEffect(() => {
        if (data?.data && token) {
            const u: any = data.data;
            // An answer that belongs to the account signed in before: never show it as this one.
            if (ownerOf(token) !== String(u._id)) return;
            dispatch(
                loginSuccess({
                    user: {
                        id: u._id,
                        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
                        email: u.email,
                        phone: u.phone || '',
                        avatar: u.avatar || '',
                        role: u.role,
                    },
                    token,
                })
            );
        }
    }, [data, token, dispatch]);

    // A stale/invalid token would make every request fail — clear it so the app is
    // cleanly logged out (only on a genuine auth failure, not a transient network error).
    useEffect(() => {
        const status = (error as any)?.status;
        if (token && (status === 401 || status === 403)) {
            dispatch(logout());
            setToken(null);
        }
    }, [error, token, dispatch]);

    return null;
}

export const ReduxProvider: React.FC<ReduxProviderProps> = ({ children }) => {
    useEffect(() => {
        store.dispatch(hydrateCart());
        store.dispatch(hydrateWishlist());
        // The bag changed in another tab: this one follows, so the next click here does not undo it.
        const onStorage = (e: StorageEvent) => {
            if (e.key === 'karmo_cart' || e.key === null) store.dispatch(hydrateCart());
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    return (
        <Provider store={store}>
            <AuthHydrator />
            {children}
        </Provider>
    );
};
