import { Suspense, useCallback, useState } from 'react';
import { lazyWithReload } from '../../lib/lazyWithReload';
import { cn } from '../../lib/utils';
import ErrorBoundary from '../ErrorBoundary';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useDismiss } from '../../hooks/useDismiss';
import Sidebar from './Sidebar';
import ThreadHeader from './ThreadHeader';
import ChatThread from './ChatThread';
import SchemaView from './SchemaView';
import SettingsDialog from './SettingsDialog';
import WorkspacesDialog from './WorkspacesDialog';
import LoadProblem from './LoadProblem';

// Dashboards (and the Recharts code they share with chat answers) load on demand.
const DashboardPage = lazyWithReload(() => import('../../pages/DashboardPage'));

/**
 * Authenticated app frame: collapsible sidebar (an overlay drawer below `md`)
 * and the main panel showing the chat thread, dashboards or the schema explorer.
 */
export default function AppShell({
  connectionMeta,
  onLogout,
  logoutPending,
  logoutFailed,
  schemaState,
  activeView,
  onViewChange,
  chatKey,
  onNewQuery,
  history,
  historyLoading,
  historyError,
  historyActionError,
  historyOpen,
  selectedHistoryItem,
  onSelectHistory,
  onRenameHistory,
  onTogglePin,
  onDeleteHistory,
  onQuerySuccess,
  pins,
  pinsLoading,
  pinsError,
  pinActionError,
  pinRefreshes,
  onRefreshPin,
  onRefreshPins,
  onPinAdded,
  onRemovePin,
  onShareChange,
  scope,
  workspaceActions,
}) {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [workspacesOpen, setWorkspacesOpen] = useState(false);
  const [settingsDialog, setSettingsDialog] = useState(null);

  const sidebarVisible = isMobile ? drawerOpen : desktopOpen;
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const toggleSidebar = () => (isMobile ? setDrawerOpen((o) => !o) : setDesktopOpen((o) => !o));

  useDismiss(isMobile && drawerOpen, closeDrawer, { outside: false });

  const requestKeyEntry = useCallback(({ onSaved } = {}) => {
    setSettingsDialog({ editKey: true, onSaved });
  }, []);

  // On phones, any sidebar navigation closes the drawer.
  const afterNav = (fn) => (...args) => {
    fn(...args);
    if (isMobile) closeDrawer();
  };

  const { schema, isLoading: schemaLoading, isRefreshing, error: schemaError, refreshSchema } = schemaState;
  const collectionCount = Array.isArray(schema?.collections)
    ? schema.collections.length + (schema.unavailableCollections?.length || 0)
    : undefined;
  const scopeWithDialog = { ...scope, collections: schema?.collections || [], onManageWorkspaces: () => setWorkspacesOpen(true) };
  const showChat = activeView === 'chat' && !historyOpen?.loading;

  return (
    <div className="vg-app flex h-[100dvh] w-full bg-vg-bg text-vg-text font-ui antialiased overflow-hidden">
      {isMobile && drawerOpen && (
        <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/60" onClick={closeDrawer} />
      )}

      <div
        className={cn(
          'shrink-0 overflow-hidden transition-[width] duration-200 ease-out motion-reduce:transition-none',
          isMobile ? 'fixed inset-y-0 left-0 z-50 shadow-[0_0_48px_rgba(0,0,0,0.6)]' : 'relative',
          sidebarVisible ? 'w-[272px]' : 'w-0'
        )}
        inert={!sidebarVisible ? true : undefined}
      >
        <ErrorBoundary label="Sidebar">
          <Sidebar
            onCollapse={toggleSidebar}
            onNewQuery={afterNav(onNewQuery)}
            activeView={activeView}
            onViewChange={afterNav(onViewChange)}
            onOpenWorkspaces={afterNav(() => setWorkspacesOpen(true))}
            history={history}
            historyLoading={historyLoading}
            historyError={historyError}
            historyActionError={historyActionError}
            onRefreshHistory={onQuerySuccess}
            activeHistoryId={activeView === 'chat' ? historyOpen?.id ?? selectedHistoryItem?.id : null}
            onSelectHistory={afterNav(onSelectHistory)}
            onRenameHistory={onRenameHistory}
            onTogglePin={onTogglePin}
            onDeleteHistory={onDeleteHistory}
            connectionMeta={connectionMeta}
            onOpenSettings={afterNav(() => setSettingsDialog({ editKey: false }))}
          />
        </ErrorBoundary>
      </div>

      <main className="flex-1 min-w-0 flex flex-col bg-vg-bg">
        <ThreadHeader
          dbName={connectionMeta?.dbName}
          collectionCount={collectionCount}
          onLogout={onLogout}
          logoutPending={logoutPending}
          showSidebarToggle={!sidebarVisible}
          onToggleSidebar={toggleSidebar}
        />
        {logoutFailed && (
          <div className="mx-3 mb-2 flex items-center justify-between gap-3 rounded-lg border border-vg-line px-3 py-2 text-sm text-vg-text-2 sm:mx-5">
            <p role="alert">Couldn’t confirm that you were disconnected.</p>
            <button type="button" className="shrink-0 text-vg-accent underline" onClick={onLogout}>Retry disconnect</button>
          </div>
        )}
        {activeView === 'dashboard' ? (
          <ErrorBoundary label="Dashboard">
            <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
              <DashboardPage
                pins={pins}
                onRemovePin={onRemovePin}
                onShareChange={onShareChange}
                isLoading={pinsLoading}
                error={pinsError}
                actionError={pinActionError}
                pinRefreshes={pinRefreshes}
                onRefreshPin={onRefreshPin}
                onRefresh={onRefreshPins}
              />
            </Suspense>
          </ErrorBoundary>
        ) : activeView === 'schema' ? (
          <ErrorBoundary label="Schema explorer">
            <SchemaView schema={schema} isLoading={schemaLoading} isRefreshing={isRefreshing} error={schemaError} onRefresh={refreshSchema} dbName={connectionMeta?.dbName} />
          </ErrorBoundary>
        ) : null}
        {activeView === 'chat' && historyOpen && (
          <div className="px-5">
            {historyOpen.loading ? (
              <p role="status" className="py-2 text-sm text-vg-text-2">Opening saved answer…</p>
            ) : (
              <LoadProblem
                message={historyOpen.message}
                onRetry={historyOpen.canRetry ? () => onSelectHistory(historyOpen.id) : undefined}
                retryLabel="Retry saved answer"
              />
            )}
          </div>
        )}
        <div className={showChat ? 'flex flex-1 min-h-0 flex-col' : 'hidden'}>
          <ErrorBoundary label="Chat" key={chatKey}>
            <ChatThread
              active={showChat}
              connectionMeta={connectionMeta}
              schema={schema}
              selectedHistoryItem={selectedHistoryItem}
              onQuerySuccess={onQuerySuccess}
              onPinAdded={onPinAdded}
              scope={scopeWithDialog}
              onRequestKeyEntry={requestKeyEntry}
            />
          </ErrorBoundary>
        </div>
      </main>

      {settingsDialog && (
        <SettingsDialog
          connectionId={connectionMeta?.connectionId}
          initialKeyForm={settingsDialog.editKey}
          onKeySaved={settingsDialog.onSaved}
          onDismiss={() => setSettingsDialog(null)}
        />
      )}
      <WorkspacesDialog
        open={workspacesOpen}
        onClose={() => setWorkspacesOpen(false)}
        workspaces={scope.workspaces}
        collections={schema?.collections || []}
        activeWorkspaceId={scope.activeWorkspaceId}
        onSelectWorkspace={scope.onSelectWorkspace}
        {...workspaceActions}
      />
    </div>
  );
}
