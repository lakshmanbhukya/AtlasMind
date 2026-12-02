import { useState, useCallback, useEffect, useRef, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { lazyWithReload } from './lib/lazyWithReload';
import { useAuth } from './hooks/useAuth';
import { useSchema } from './hooks/useSchema';
import { useWorkspaces } from './hooks/useWorkspaces';
import { LogoMark } from './components/ui/vg/primitives';
import {
  fetchDashboard,
  refreshDashboardPin,
  removeDashboardPin,
  fetchQueryHistory,
  fetchQueryHistorySnapshot,
  renameQueryHistoryItem,
  setQueryHistoryPinned,
  deleteQueryHistoryItem,
} from './services/api';

// Separate chunks: visitors never download the app, and signed-in users never
// download the GSAP landing page.
const AppShell = lazyWithReload(() => import('./components/app/AppShell'));
const LandingPage = lazyWithReload(() => import('./components/landing/LandingPage'));

function LoadingScreen({ message }) {
  return (
    <div className="flex items-center justify-center h-[100dvh] bg-vg-bg font-ui">
      <div role="status" className="flex flex-col items-center gap-4">
        <span className="animate-pulse motion-reduce:animate-none">
          <LogoMark />
        </span>
        <p className="text-[13.5px] text-vg-text-3">{message}</p>
      </div>
    </div>
  );
}

/**
 * App — Root component.
 *
 * Auth flow:
 *   1. useAuth() pings GET /api/auth/me on mount
 *   2. first check → loading screen
 *   3. isAuthenticated=true  → AppShell (sidebar + chat / dashboards / schema)
 *   4. isAuthenticated=false → LandingPage; on connect → refetch() → AppShell
 */
export default function App() {
  const { isAuthenticated, connectionMeta, initialLoading, sessionCheckFailed, logout, logoutPending, logoutFailed, refetch } = useAuth();
  if (initialLoading) {
    return <LoadingScreen message="Checking your session…" />;
  }

  if (sessionCheckFailed) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-vg-bg px-4 text-center font-ui text-vg-text">
        <p role="alert">Couldn’t check your session. Please try again.</p>
        <button type="button" className="rounded-lg border border-vg-line px-4 py-2" onClick={refetch}>Retry</button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<LoadingScreen message="Loading…" />}>
        <LandingPage onConnected={refetch} />
      </Suspense>
    );
  }

  return <ConnectedApp key={connectionMeta.connectionId} connectionMeta={connectionMeta} logout={logout} logoutPending={logoutPending} logoutFailed={logoutFailed} />;
}

function ConnectedApp({ connectionMeta, logout, logoutPending, logoutFailed }) {
  const { connectionId } = connectionMeta;
  const queryClient = useQueryClient();
  const { workspaces, isFetching: workspacesLoading, error: workspacesError, refetch: loadWorkspaces,
    createWorkspace, updateWorkspace, deleteWorkspace } = useWorkspaces(connectionId);
  const schemaState = useSchema(connectionId);

  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [scopeMode, setScopeMode] = useState('all');
  const [selectedCollections, setSelectedCollections] = useState([]);

  const handleSelectWorkspace = useCallback((id, collections) => {
    setActiveWorkspaceId(id);
    if (id) {
      setScopeMode('selected');
      setSelectedCollections(collections || []);
    } else {
      setScopeMode('all');
      setSelectedCollections([]);
    }
  }, []);

  const [chatKey, setChatKey] = useState(0);
  const [pins, setPins] = useState([]);
  const [activeView, setActiveView] = useState('chat'); // 'chat' | 'dashboard' | 'schema'
  const [pinsLoading, setPinsLoading] = useState(true);
  const [pinsError, setPinsError] = useState(null);
  const [pinActionError, setPinActionError] = useState(null);
  const [pinRefreshes, setPinRefreshes] = useState({});
  const pinsRequest = useRef(0);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(null);
  const [historyActionError, setHistoryActionError] = useState(null);
  const historyRequest = useRef(0);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(null);
  const snapshotRequest = useRef(null);

  const loadPins = useCallback(async () => {
    const request = ++pinsRequest.current;
    setPinsLoading(true);
    try {
      const data = await fetchDashboard();
      if (request !== pinsRequest.current) return;
      setPins(data.data || []);
      setPinsError(null);
    } catch {
      if (request === pinsRequest.current) setPinsError('Couldn’t load dashboards.');
    } finally {
      if (request === pinsRequest.current) setPinsLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    const searches = { queryKey: ['history-search', connectionId] };
    queryClient.cancelQueries(searches).then(() => queryClient.invalidateQueries(searches));
    const request = ++historyRequest.current;
    setHistoryLoading(true);
    try {
      const hist = await fetchQueryHistory();
      if (request !== historyRequest.current) return;
      setHistory(hist || []);
      setHistoryError(null);
    } catch {
      if (request === historyRequest.current) setHistoryError('Couldn’t load query history.');
    } finally {
      if (request === historyRequest.current) setHistoryLoading(false);
    }
  }, [connectionId, queryClient]);

  useEffect(() => {
    loadPins();
    loadHistory();
    return () => snapshotRequest.current?.controller.abort();
  }, [loadPins, loadHistory]);

  const handleRemovePin = useCallback(async (pinId) => {
    setPinActionError(null);
    try {
      await removeDashboardPin(pinId);
      setPins((prev) => prev.filter((p) => (p._id || p.id) !== pinId));
      loadPins();
    } catch {
      setPinActionError('Couldn’t remove the dashboard pin. Try removing it again.');
    }
  }, [loadPins]);

  const handleShareChange = useCallback((pinId, shared) => {
    setPins((prev) => prev.map((pin) => (pin._id || pin.id) === pinId ? { ...pin, shared } : pin));
    loadPins();
  }, [loadPins]);

  const handleRefreshPin = async (pinId) => {
    setPinRefreshes((previous) => ({ ...previous, [pinId]: 'pending' }));
    try {
      const { results, lastRefreshedAt } = await refreshDashboardPin(pinId);
      setPins((previous) => previous.map((pin) =>
        (pin._id || pin.id) === pinId ? { ...pin, results, lastRefreshedAt } : pin));
      setPinRefreshes((previous) => ({ ...previous, [pinId]: null }));
      loadPins();
    } catch {
      setPinRefreshes((previous) => ({ ...previous, [pinId]: 'error' }));
    }
  };

  const handleNewQuery = useCallback(() => {
    snapshotRequest.current?.controller.abort();
    setHistoryOpen(null);
    setActiveView('chat');
    setSelectedHistoryItem(null);
    setChatKey((k) => k + 1);
  }, []);

  const handleSelectHistory = useCallback(async (id) => {
    setActiveView('chat');
    snapshotRequest.current?.controller.abort();
    if (id === selectedHistoryItem?.id) {
      setHistoryOpen(null);
      return;
    }
    const controller = new AbortController();
    snapshotRequest.current = { id, controller };
    setHistoryOpen({ id, loading: true });
    try {
      const snapshot = await fetchQueryHistorySnapshot(id, controller.signal);
      if (controller.signal.aborted) return;
      if (snapshot?.id !== id) throw new Error('Invalid history snapshot');
      setSelectedHistoryItem(snapshot);
      setHistoryOpen(null);
    } catch (error) {
      if (controller.signal.aborted) return;
      const missing = error.response?.status === 404;
      setHistoryOpen({
        id,
        message: missing ? 'This saved answer is no longer available.' : 'Couldn’t open the saved answer.',
        canRetry: !missing,
      });
      if (missing) loadHistory();
    } finally {
      if (snapshotRequest.current?.controller === controller) snapshotRequest.current = null;
    }
  }, [selectedHistoryItem?.id, loadHistory]);

  const handleRenameHistory = useCallback(async (id, name) => {
    setHistoryActionError(null);
    try {
      await renameQueryHistoryItem(id, name);
      setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, query: name } : h)));
      loadHistory();
    } catch {
      setHistoryActionError('Couldn’t rename the saved query. Try renaming it again.');
    }
  }, [loadHistory]);

  const handleTogglePin = useCallback(async (id, pinned) => {
    setHistoryActionError(null);
    try {
      await setQueryHistoryPinned(id, pinned);
      setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, pinned } : h)));
      loadHistory();
    } catch {
      setHistoryActionError(pinned ? 'Couldn’t pin the saved query.' : 'Couldn’t unpin the saved query.');
    }
  }, [loadHistory]);

  const handleDeleteHistory = useCallback(async (id) => {
    setHistoryActionError(null);
    try {
      await deleteQueryHistoryItem(id);
      setHistory((prev) => prev.filter((h) => h.id !== id));
      if (snapshotRequest.current?.id === id) snapshotRequest.current.controller.abort();
      setHistoryOpen((previous) => previous?.id === id ? null : previous);
      setSelectedHistoryItem((previous) => previous?.id === id ? null : previous);
      loadHistory();
    } catch {
      setHistoryActionError('Couldn’t delete the saved query. Try deleting it again.');
    }
  }, [loadHistory]);

  return (
    <Suspense fallback={<LoadingScreen message="Loading your workspace…" />}>
      <AppShell
        connectionMeta={connectionMeta}
        onLogout={logout}
        logoutPending={logoutPending}
        logoutFailed={logoutFailed}
        schemaState={schemaState}
        activeView={activeView}
        onViewChange={setActiveView}
        chatKey={chatKey}
        onNewQuery={handleNewQuery}
        history={history}
        historyLoading={historyLoading}
        historyError={historyError}
        historyActionError={historyActionError}
        historyOpen={historyOpen}
        selectedHistoryItem={selectedHistoryItem}
        onSelectHistory={handleSelectHistory}
        onRenameHistory={handleRenameHistory}
        onTogglePin={handleTogglePin}
        onDeleteHistory={handleDeleteHistory}
        onQuerySuccess={loadHistory}
        pins={pins}
        pinsLoading={pinsLoading}
        pinsError={pinsError}
        pinActionError={pinActionError}
        pinRefreshes={pinRefreshes}
        onRefreshPin={handleRefreshPin}
        onRefreshPins={loadPins}
        onPinAdded={loadPins}
        onRemovePin={handleRemovePin}
        onShareChange={handleShareChange}
        scope={{
          workspaces,
          activeWorkspaceId,
          onSelectWorkspace: handleSelectWorkspace,
          scopeMode,
          onChangeScopeMode: setScopeMode,
          selectedCollections,
          onSetCollections: setSelectedCollections,
        }}
        workspaceActions={{
          workspacesLoading,
          workspacesError,
          onRefreshWorkspaces: loadWorkspaces,
          onCreateWorkspace: createWorkspace,
          onUpdateWorkspace: updateWorkspace,
          onDeleteWorkspace: deleteWorkspace,
        }}
      />
    </Suspense>
  );
}
