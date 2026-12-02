import axios from 'axios';
import { apiErrorMessage } from '../lib/apiError';
import { readQueryStream } from '../lib/queryStream';
import { recordingExtension } from '../lib/recordingFormat';

export { apiErrorMessage };

/**
 * Axios instance for all AtlasMind API calls.
 *
 * withCredentials: true — ensures the httpOnly `am_token` JWT cookie is sent
 * with every request automatically. No manual connectionId needed.
 */
const api = axios.create({
    baseURL: (import.meta.env.VITE_SERVER_URL || window.location.origin).replace(/\/$/, '') + '/api/',
    timeout: 60000,
    withCredentials: true, // Send cookies on every request
    headers: {
        'Content-Type': 'application/json',
    },
});

const sessionLossListeners = new Set();
// Late responses from a previous sign-in must not clear the current workspace.
let sessionVersion = 0;

export function onSessionLoss(listener) {
    sessionLossListeners.add(listener);
    return () => sessionLossListeners.delete(listener);
}

function reportSessionLoss(response, version) {
    const code = response?.data?.error?.code;
    if (version !== sessionVersion || response?.status !== 401 ||
        (code !== 'session_expired' && code !== 'unauthenticated')) return;
    sessionVersion += 1;
    sessionLossListeners.forEach((listener) => listener());
}

api.interceptors.request.use((config) => {
    config.sessionVersion = sessionVersion;
    return config;
}, undefined, { synchronous: true });

// Response interceptor — log errors (dev only) but preserve the full response for callers
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.config?.url !== 'auth/me') {
            reportSessionLoss(error.response, error.config?.sessionVersion);
        }
        if (import.meta.env.DEV) console.error('[API Error]', apiErrorMessage(error));
        // IMPORTANT: re-throw the original error, not a plain Error,
        // so callers can access error.response.data (e.g. availableDatabases)
        return Promise.reject(error);
    }
);

// ─── Connections API ────────────────────────────────────────────────────────

/**
 * List the non-empty databases a connection string can see (public, no session).
 * @param {string} connectionString
 * @returns {Promise<Array<{ name: string, collectionCount: number }>>}
 */
export async function listDatabases(connectionString) {
    const { data } = await api.post('connections/databases', { connectionString });
    return data.databases || [];
}

// ─── Query API ──────────────────────────────────────────────────────────────

/**
 * Send a natural language query → MQL → execute → visualize.
 * @param {{ text: string, model?: string, collections?: string[], bypassAmbiguity?: boolean,
 *           clarifications?: object, workspaceId?: string, expectedPayer?: 'managed' | 'personal' }} payload
 *   `expectedPayer` is the payer the user saw; the server answers 409 settings_changed when it no longer matches.
 * @returns {Promise<object>} { aiMessage, pipeline, results, chartType, ... }
 */
export async function sendQuery(payload) {
    const { data } = await api.post('query', payload);
    return data;
}

const STREAM_TIMEOUT_MS = 120000;

/**
 * Same request as sendQuery, over POST /api/query/stream (SSE): `onProgress(stage)`
 * gets 'scope' | 'schema' | 'ambiguity' | 'generating' | 'safety' | 'executing'.
 * Resolves with the same body sendQuery would, and rejects with the same axios-shaped
 * `{ response: { status, data } }` on a non-2xx result (see lib/queryStream.js).
 * Only a pre-stream 501 streaming_unsupported response permits JSON fallback.
 * @param {object} payload - as sendQuery
 * @param {(stage: string) => void} [onProgress]
 * @returns {Promise<object>}
 */
export async function streamQuery(payload, onProgress) {
    const version = sessionVersion;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), STREAM_TIMEOUT_MS);
    let res;
    try {
        res = await fetch(`${api.defaults.baseURL}query/stream`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
            body: JSON.stringify(payload),
            signal: controller.signal,
        });
        return await readQueryStream(res, onProgress);
    } catch (err) {
        reportSessionLoss(err?.response, version);
        if (version === sessionVersion && res?.status === 501 &&
            !res.headers.get('content-type')?.includes('text/event-stream') &&
            err?.response?.data?.error?.code === 'streaming_unsupported') {
            return sendQuery(payload);
        }
        if (err?.response) throw err;
        if (controller.signal.aborted) throw new Error('The query timed out. It may have reached the server. Retry if you want to send it again.');
        throw new Error('The connection was interrupted. The query may have reached the server. Retry if you want to send it again.');
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Approve and execute a staged write operation.
 * @param {string} approvalToken
 * @returns {Promise<object>}
 */
export async function approveWriteQuery(approvalToken) {
    const { data } = await api.post('query/approve', { approvalToken });
    return data;
}

/**
 * Send audio blob for speech-to-query.
 * @param {Blob} audioBlob
 * @param {string} [model]
 * @param {{ collections?: string[], workspaceId?: string, expectedPayer?: 'managed' | 'personal' }} [scopeOptions]
 *   same scope as sendQuery, plus the payer the user saw (409 settings_changed when it no longer matches)
 * @returns {Promise<object>}
 */
export async function sendVoice(audioBlob, model, scopeOptions = {}) {
    const extension = recordingExtension(audioBlob.type);
    if (!extension) throw new Error('Unsupported recording format.');
    const formData = new FormData();
    formData.append('audio', audioBlob, `recording.${extension}`);
    if (model) {
        formData.append('model', model);
    }
    // Multipart fields are strings, so the collection list travels as JSON
    if (Array.isArray(scopeOptions.collections) && scopeOptions.collections.length > 0) {
        formData.append('collections', JSON.stringify(scopeOptions.collections));
    }
    if (scopeOptions.workspaceId) {
        formData.append('workspaceId', scopeOptions.workspaceId);
    }
    if (scopeOptions.expectedPayer) {
        formData.append('expectedPayer', scopeOptions.expectedPayer);
    }
    const { data } = await api.post('voice', formData, {
        headers: { 'Content-Type': undefined },
        timeout: 45000,
    });
    return data;
}

// ─── Schema API ─────────────────────────────────────────────────────────────

/**
 * Fetch the database schema (collections + fields) for the authenticated user's DB.
 * @param {boolean} forceRefresh
 * @returns {Promise<object>}
 */
export async function fetchSchema(forceRefresh = false) {
    const endpoint = forceRefresh ? 'schema/refresh' : 'schema';
    const { data } = await api.get(endpoint);
    return data.data || data;
}

// ─── Query History ──────────────────────────────────────────────────────────

/**
 * Fetch recent query history for the sidebar.
 * @returns {Promise<Array>}
 */
export async function fetchQueryHistory() {
    const { data } = await api.get('query/history');
    return data.data || [];
}

export async function searchQueryHistory(term, signal) {
    const { data } = await api.post('query/history/search', { term }, { signal });
    return data.data || [];
}

/** Load the saved answer when the sidebar entry is opened. */
export async function fetchQueryHistorySnapshot(id, signal) {
    const { data } = await api.get(`query/history/${encodeURIComponent(id)}`, { signal });
    return data.data;
}

/**
 * Delete a specific query history item.
 * @param {string} id
 * @returns {Promise<object>}
 */
export async function deleteQueryHistoryItem(id) {
    const { data } = await api.delete(`query/history/${id}`);
    return data;
}

/**
 * Rename a query history item's display label.
 * @param {string} id
 * @param {string} name
 * @returns {Promise<object>}
 */
export async function renameQueryHistoryItem(id, name) {
    const { data } = await api.patch(`query/history/${id}`, { name });
    return data;
}

/**
 * Pin or unpin a query history item. Pinned items always appear in the history list.
 * @param {string} id
 * @param {boolean} pinned
 * @returns {Promise<object>}
 */
export async function setQueryHistoryPinned(id, pinned) {
    const { data } = await api.patch(`query/history/${id}`, { pinned });
    return data;
}


// ─── Dashboard API ──────────────────────────────────────────────────────────

/** @returns {Promise<Array>} */
export async function fetchDashboard() {
    const { data } = await api.get('dashboard');
    return data;
}

export async function refreshDashboardPin(pinId) {
    const { data } = await api.post(`dashboard/${encodeURIComponent(pinId)}/refresh`);
    return data.data;
}

/**
 * @param {{ query, pipeline, collection, chartType, name? }} pin
 * @returns {Promise<object>}
 */
export async function pinToDashboard(pin) {
    const { data } = await api.post('dashboard/pin', pin);
    return data;
}

/** @param {string} pinId */
export async function removeDashboardPin(pinId) {
    await api.delete(`dashboard/${pinId}`);
}

/**
 * Create (or reuse) a pin's secret share token.
 * @param {string} pinId
 * @returns {Promise<{ shareToken: string }>}
 */
export async function shareDashboardPin(pinId) {
    const { data } = await api.post(`dashboard/${pinId}/share`);
    return data.data;
}

/**
 * Revoke a pin's public link (the pin stays on the dashboard).
 * @param {string} pinId
 */
export async function unshareDashboardPin(pinId) {
    await api.delete(`dashboard/${pinId}/share`);
}

/** @param {string} shareToken @param {AbortSignal} [signal] */
export async function fetchSharedDashboardPin(shareToken, signal) {
    const { data } = await api.get(`dashboard/shared/${encodeURIComponent(shareToken)}`, { signal });
    return data;
}

// ─── Workspace API ──────────────────────────────────────────────────────────

/**
 * Fetch all saved workspaces for the active connection.
 * @returns {Promise<Array>}
 */
export async function fetchWorkspaces() {
    const { data } = await api.get('workspaces');
    return data.data || data;
}

/**
 * Create a new workspace.
 * @param {{ name: string, collections: string[] }} workspaceData
 * @returns {Promise<object>}
 */
export async function createWorkspace(workspaceData) {
    const { data } = await api.post('workspaces', workspaceData);
    return data.data || data;
}

/**
 * Update an existing workspace by ID.
 * @param {string} id
 * @param {{ name?: string, collections?: string[] }} updateData
 * @returns {Promise<object>}
 */
export async function updateWorkspace(id, updateData) {
    const { data } = await api.patch(`workspaces/${id}`, updateData);
    return data.data || data;
}

/**
 * Delete a workspace by ID.
 * @param {string} id
 * @returns {Promise<object>}
 */
export async function deleteWorkspace(id) {
    const { data } = await api.delete(`workspaces/${id}`);
    return data.data || data;
}

// ─── Provider settings (who pays for Groq calls) ────────────────────────────

/**
 * This sign-in's Groq settings. Never contains the key itself.
 * @returns {Promise<{ mode: 'managed' | 'personal', hasKey: boolean, keyLast4: string | null,
 *   keyExpiresAt: string | null, allowedModels: string[], requiresReconnectForPersonal?: boolean,
 *   managedAllowance: { tokensRemaining: number | null, audioSecondsRemaining: number | null,
 *   resetAt: string, mode: 'enforce' | 'observe' | 'off' } }>}
 */
export async function getProviderSettings() {
    const { data } = await api.get('provider-settings');
    return data;
}

/**
 * Validate and store a personal Groq key for this sign-in, and switch to it.
 * An invalid key rejects with 422 `provider_key_invalid` and leaves the settings unchanged.
 * @param {string} apiKey
 * @returns {Promise<object>} the new settings (as getProviderSettings)
 */
export async function saveProviderKey(apiKey) {
    const { data } = await api.put('provider-settings/key', { apiKey });
    return data;
}

/**
 * @param {'managed' | 'personal'} mode - `personal` needs a stored key
 * @returns {Promise<object>} the new settings
 */
export async function setProviderMode(mode) {
    const { data } = await api.patch('provider-settings', { mode });
    return data;
}

/** Remove the personal key and switch back to the AtlasMind allowance. @returns {Promise<object>} the new settings */
export async function deleteProviderKey() {
    const { data } = await api.delete('provider-settings/key');
    return data;
}

// ─── Auth / connection API ──────────────────────────────────────────────────

/** Current session (`auth/me`). */
export async function getSession() {
    const { data } = await api.get('auth/me');
    return data;
}

export async function logout() {
    const { data } = await api.post('auth/logout');
    if (data?.success !== true) throw new Error('Logout could not be confirmed.');
    sessionVersion += 1;
}

/** @param {{ connectionString: string, dbName: string, label?: string }} payload */
export async function connect(payload) {
    const { data } = await api.post('connections/connect', payload);
    if (data?.success) sessionVersion += 1;
    return data;
}

export default api;
