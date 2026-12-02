import { useState, useEffect, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSession, logout as apiLogout, onSessionLoss } from '../services/api';
import { PROVIDER_SETTINGS_KEY } from './useProviderSettings';

/**
 * useAuth — manages sessionstate via the httpOnly JWT cookie.
 *
 * On mount, pings GET /api/auth/me to determine if a valid session exists.
 * - isAuthenticated: true if the JWT cookie is present and valid
 * - connectionMeta: { connectionId, dbName, label, lastConnectedAt }
 * - isLoading: true during the initial auth check
 * - logout(): POSTs to /api/auth/logout, clears state
 * - refetch(): re-runs the auth check (call after successful connect)
 *
 * Logout and reconnect drop the cached provider settings: a personal Groq key
 * belongs to one sign-in, so the next one must not show (or send) its mode.
 */
export function useAuth() {
    const [connectionMeta, setConnectionMeta] = useState(null);
    const [initialLoading, setInitialLoading] = useState(true);
    const [sessionCheckFailed, setSessionCheckFailed] = useState(false);
    const [logoutPending, setLogoutPending] = useState(false);
    const [logoutFailed, setLogoutFailed] = useState(false);
    const sessionCheck = useRef(0);
    const queryClient = useQueryClient();
    const clearProviderSettings = useCallback(
        () => queryClient.removeQueries({ queryKey: [PROVIDER_SETTINGS_KEY] }),
        [queryClient]
    );

    const clearSession = useCallback(() => {
        sessionCheck.current += 1;
        clearProviderSettings();
        setConnectionMeta(null);
        setSessionCheckFailed(false);
        setInitialLoading(false);
        setLogoutFailed(false);
    }, [clearProviderSettings]);

    const checkSession = useCallback(async () => {
        const request = ++sessionCheck.current;
        setInitialLoading(true);
        setSessionCheckFailed(false);
        try {
            const data = await getSession();
            if (request !== sessionCheck.current) return;
            if (!data?.success || !data.connectionId) throw new Error('Invalid session response');
            const { connectionId, dbName, label, lastConnectedAt } = data;
            setConnectionMeta({ connectionId, dbName, label, lastConnectedAt });
        } catch (error) {
            if (request !== sessionCheck.current) return;
            if (error?.response?.status === 401) clearSession();
            else setSessionCheckFailed(true);
        } finally {
            if (request === sessionCheck.current) setInitialLoading(false);
        }
    }, [clearSession]);

    useEffect(() => {
        const unsubscribe = onSessionLoss(clearSession);
        checkSession();
        return () => {
            unsubscribe();
            sessionCheck.current += 1;
        };
    }, [checkSession, clearSession]);

    const logout = useCallback(async () => {
        setLogoutPending(true);
        setLogoutFailed(false);
        try {
            await apiLogout();
            clearSession();
        } catch {
            setLogoutFailed(true);
        } finally {
            setLogoutPending(false);
        }
    }, [clearSession]);

    const refetch = useCallback(() => {
        clearProviderSettings();
        return checkSession();
    }, [clearProviderSettings, checkSession]);

    return {
        isAuthenticated: Boolean(connectionMeta),
        connectionMeta,
        initialLoading,
        sessionCheckFailed,
        logout,
        logoutPending,
        logoutFailed,
        refetch,
    };
}
