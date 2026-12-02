import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Plus, Search, MessageSquare, LayoutDashboard, Database, Folder, ChevronDown, Settings, PanelLeft, X, RefreshCw,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { focusRing, LogoMark } from '../ui/vg/primitives';
import { initials } from '../../lib/turnFormat';
import { searchQueryHistory } from '../../services/api';
import ChartTypeIcon from './ChartTypeIcon';
import RowMenu from './RowMenu';
import LoadProblem from './LoadProblem';

function NavItem({ icon: Icon, label, active, onClick, ...props }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      {...props}
      className={cn(
        'w-full h-10 px-3 rounded-lg flex items-center gap-3 text-[14.5px] transition-colors',
        active ? 'bg-vg-surface-2 text-vg-text' : 'text-vg-text-2 hover:bg-vg-surface hover:text-vg-text',
        focusRing
      )}
    >
      <Icon size={17} aria-hidden="true" />
      {label}
    </button>
  );
}

function SectionToggle({ label, open, onToggle, controls }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={cn('h-7 px-3 rounded-md flex items-center gap-1 text-[12.5px] text-vg-text-3 hover:text-vg-text-2', focusRing)}
    >
      {label}
      <ChevronDown size={12} className={cn('transition-transform', !open && '-rotate-90')} aria-hidden="true" />
    </button>
  );
}

function HistoryRow({ item, active, onSelect, onRename, onTogglePin, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draft, setDraft] = useState(item.query);
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    const name = draft.trim();
    setEditing(false);
    if (name && name !== item.query) onRename(item.id, name);
    else setDraft(item.query);
  };

  if (editing) {
    return (
      <li className="h-9 px-1.5 flex items-center">
        <label className="sr-only" htmlFor={`rename-${item.id}`}>Rename query</label>
        <input
          id={`rename-${item.id}`}
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setDraft(item.query);
              setEditing(false);
            }
          }}
          className="w-full h-8 px-2.5 rounded-md bg-vg-bg border border-vg-accent-deep outline-none text-[14px] text-vg-text"
        />
      </li>
    );
  }

  return (
    <li
      className={cn(
        'group relative h-9 rounded-lg flex items-center text-[14px]',
        active || menuOpen ? 'bg-vg-surface text-vg-text' : 'text-vg-text-2 hover:bg-vg-surface hover:text-vg-text'
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(item.id)}
        aria-current={active ? 'true' : undefined}
        title={item.query}
        className={cn('h-full flex-1 min-w-0 pl-3 pr-9 rounded-lg text-left truncate', focusRing)}
      >
        {item.query}
      </button>
      {!menuOpen && (
        <ChartTypeIcon chartType={item.chartType} size={14} aria-hidden="true" className="absolute right-3 text-vg-text-3 pointer-events-none group-hover:hidden group-focus-within:hidden" />
      )}
      <RowMenu
        title={item.query}
        pinned={item.pinned}
        onOpenChange={setMenuOpen}
        onRename={() => {
          setDraft(item.query);
          setEditing(true);
        }}
        onTogglePin={() => onTogglePin(item.id, !item.pinned)}
        onDelete={() => onDelete(item.id)}
      />
    </li>
  );
}

export default function Sidebar({
  onCollapse,
  onNewQuery,
  activeView,
  onViewChange,
  onOpenWorkspaces,
  history = [],
  historyLoading,
  historyError,
  historyActionError,
  onRefreshHistory,
  activeHistoryId,
  onSelectHistory,
  onRenameHistory,
  onTogglePin,
  onDeleteHistory,
  connectionMeta,
  onOpenSettings,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');
  const [pinnedOpen, setPinnedOpen] = useState(true);
  const [recentsOpen, setRecentsOpen] = useState(true);
  const [avatarStatus, setAvatarStatus] = useState('loading');
  const searchRef = useRef(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const term = query.trim();
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTerm(term), 250);
    return () => clearTimeout(timer);
  }, [term]);

  const canSearch = Boolean(term) && term === debouncedTerm;
  const search = useQuery({
    queryKey: ['history-search', connectionMeta?.connectionId, canSearch ? debouncedTerm : ''],
    queryFn: ({ signal }) => searchQueryHistory(debouncedTerm, signal),
    enabled: canSearch,
    staleTime: 0,
    retry: false,
  });
  const pinned = history.filter((h) => h.pinned);
  const recents = history.filter((h) => !h.pinned);

  const rowProps = {
    onSelect: onSelectHistory,
    onRename: onRenameHistory,
    onTogglePin,
    onDelete: onDeleteHistory,
  };

  const label = connectionMeta?.label || connectionMeta?.dbName || 'Connected';

  return (
    <nav aria-label="AtlasMind" className="h-full w-[272px] bg-vg-sidebar border-r border-vg-line-soft flex flex-col font-ui text-vg-text">
      <div className="h-14 shrink-0 px-3 flex items-center justify-between">
        <div className="flex items-center gap-2 pl-1">
          <LogoMark size="sm" />
          <span className="text-[15px] font-semibold tracking-tight">AtlasMind</span>
        </div>
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={onCollapse}
          className={cn('w-8 h-8 rounded-md flex items-center justify-center text-vg-text-3 hover:bg-vg-surface hover:text-vg-text', focusRing)}
        >
          <PanelLeft size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="px-2 flex flex-col gap-0.5">
        <NavItem icon={Plus} label="New query" onClick={onNewQuery} />
        {searchOpen ? (
          <div className="h-10 px-3 rounded-lg bg-vg-surface flex items-center gap-3">
            <Search size={17} className="text-vg-text-3 shrink-0" aria-hidden="true" />
            <label className="sr-only" htmlFor="history-search">Search queries</label>
            <input
              id="history-search"
              ref={searchRef}
              value={query}
              maxLength={200}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setQuery('');
                  setSearchOpen(false);
                }
              }}
              placeholder="Search queries"
              className="flex-1 min-w-0 bg-transparent outline-none text-[14.5px] text-vg-text placeholder:text-vg-text-3"
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              className={cn('w-6 h-6 rounded flex items-center justify-center text-vg-text-3 hover:text-vg-text', focusRing)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <NavItem icon={Search} label="Search" onClick={() => setSearchOpen(true)} />
        )}
        <NavItem icon={MessageSquare} label="Chat" active={activeView === 'chat'} onClick={() => onViewChange('chat')} />
        <NavItem icon={LayoutDashboard} label="Dashboards" active={activeView === 'dashboard'} onClick={() => onViewChange('dashboard')} />
        <NavItem icon={Database} label="Schema explorer" active={activeView === 'schema'} onClick={() => onViewChange('schema')} />
        <NavItem icon={Folder} label="Workspaces" onClick={onOpenWorkspaces} aria-haspopup="dialog" />
      </div>

      {term ? (
        <section className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 pt-4" aria-label="Query search results">
          {historyActionError && <LoadProblem message={historyActionError} />}
          {(!canSearch || search.isFetching) && <p role="status" className="px-3 py-2 text-[13px] text-vg-text-3">Searching saved queries…</p>}
          {canSearch && search.isError && <LoadProblem message="Couldn’t search saved queries." onRetry={search.refetch} retryLabel="Retry search" busy={search.isFetching} />}
          {canSearch && search.isSuccess && (
            search.data.length ? (
              <ul className="flex flex-col gap-0.5">
                {search.data.map((item) => (
                  <HistoryRow key={item.id} item={item} active={item.id === activeHistoryId} {...rowProps} />
                ))}
              </ul>
            ) : !search.isFetching && <p role="status" className="px-3 py-2 text-[13px] text-vg-text-3">No saved queries match.</p>
          )}
        </section>
      ) : <div className="flex-1 min-h-0 overflow-y-auto pb-3">
        <div className="mt-4 flex items-center justify-between px-3">
          <span className="text-[12.5px] font-medium text-vg-text-2">Query history</span>
          <button
            type="button"
            aria-label="Refresh history"
            title="Refresh history"
            onClick={onRefreshHistory}
            disabled={historyLoading}
            className={cn('rounded-md p-1.5 text-vg-text-3 hover:text-vg-text disabled:opacity-50', focusRing)}
          >
            <RefreshCw size={14} className={historyLoading ? 'animate-spin' : undefined} aria-hidden="true" />
          </button>
        </div>
        <div className="px-3">
          {historyError && <LoadProblem message={historyError} onRetry={onRefreshHistory} retryLabel="Retry history" busy={historyLoading} />}
          {historyActionError && <LoadProblem message={historyActionError} />}
        </div>
        {pinned.length > 0 && (
          <section className="mt-6 px-2" aria-label="Pinned queries">
            <SectionToggle label="Pinned" open={pinnedOpen} onToggle={() => setPinnedOpen((o) => !o)} controls="pinned-list" />
            {pinnedOpen && (
              <ul id="pinned-list" className="mt-0.5 flex flex-col gap-0.5">
                {pinned.map((item) => (
                  <HistoryRow key={item.id} item={item} active={item.id === activeHistoryId} {...rowProps} />
                ))}
              </ul>
            )}
          </section>
        )}

        <section className={cn('px-2', pinned.length > 0 ? 'mt-5' : 'mt-6')} aria-label="Recent queries">
          <SectionToggle label="Recents" open={recentsOpen} onToggle={() => setRecentsOpen((o) => !o)} controls="recents-list" />
          {recentsOpen && (
            <ul id="recents-list" className="mt-0.5 flex flex-col gap-0.5">
              {historyLoading && history.length === 0 &&
                [70, 55, 82, 64].map((w) => (
                  <li key={w} aria-hidden="true" className="h-9 px-3 flex items-center">
                    <span className="h-3 rounded bg-vg-surface vg-shimmer" style={{ width: `${w}%` }} />
                  </li>
                ))}
              {!historyLoading && !historyError && recents.length === 0 && (
                <li className="px-3 py-2 text-[13px] text-vg-text-3">
                  {pinned.length > 0 ? 'No recent queries.' : 'Questions you ask appear here.'}
                </li>
              )}
              {recents.map((item) => (
                <HistoryRow key={item.id} item={item} active={item.id === activeHistoryId} {...rowProps} />
              ))}
            </ul>
          )}
        </section>
      </div>}

      <div className="relative h-16 shrink-0 px-3 border-t border-vg-line-soft flex items-center gap-3">
        <span aria-hidden="true" className="relative w-8 h-8 shrink-0 overflow-hidden rounded-full bg-[var(--vg-avatar)] flex items-center justify-center text-[12px] font-semibold">
          {avatarStatus !== 'loaded' && initials(label)}
          {avatarStatus !== 'failed' && (
            <img
              src="https://open-bot-avatars-api.vercel.app/api/avatar"
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className={cn('absolute inset-0 h-full w-full object-cover', avatarStatus !== 'loaded' && 'invisible')}
              onLoad={() => setAvatarStatus('loaded')}
              onError={() => setAvatarStatus('failed')}
            />
          )}
        </span>
        <span className="flex-1 min-w-0 text-[14px] text-vg-text truncate" title={label}>{label}</span>
        <button
          type="button"
          aria-label="Settings"
          aria-haspopup="dialog"
          onClick={onOpenSettings}
          className={cn('w-8 h-8 rounded-md flex items-center justify-center text-vg-text-3 hover:bg-vg-surface hover:text-vg-text', focusRing)}
        >
          <Settings size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
