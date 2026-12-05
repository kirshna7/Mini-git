import React, { useState } from 'react';
import {
  LayoutDashboard,
  GitBranch,
  FileCode2,
  History,
  GitCompare,
  Layers,
  Undo2,
  Redo2,
  Save,
  FolderOpen,
  Menu,
  X,
  GitCommitHorizontal,
} from 'lucide-react';
import { Badge, Button } from '../ui';
import { FileExplorer } from '../workspace/FileExplorer';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'editor', label: 'Code Editor', icon: FileCode2 },
  { id: 'history', label: 'Version History', icon: History },
  { id: 'diff', label: 'Compare Versions', icon: GitCompare },
  { id: 'stacks', label: 'Undo / Redo Stacks', icon: Layers },
];

export function AppShell({
  activeView,
  onSelectView,
  files,
  activeFilename,
  dirtyFiles,
  onSelectFile,
  onOpenNewFileModal,
  onRequestDeleteFile,
  onOpenCommitModal,
  undoCount,
  redoCount,
  onUndo,
  onRedo,
  onSaveProject,
  onLoadProject,
  versionCount,
  statusMessage,
  editorCursor,
  activeLanguage,
  children,
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleNavClick = (viewId) => {
    onSelectView(viewId);
    setMobileNavOpen(false);
  };

  const handleFileClick = (filename) => {
    onSelectFile(filename);
    onSelectView('editor');
    setMobileNavOpen(false);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-sidebar border-r border-border-subtle">
      {/* Brand Header */}
      <div className="h-14 px-4 border-b border-border-subtle flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-2.5 text-left rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
        >
          <div className="w-7 h-7 rounded-lg bg-lavender-soft border border-lavender-border flex items-center justify-center shrink-0">
            <GitBranch className="w-4 h-4 text-lavender" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold tracking-tight text-ink-primary leading-none">
              MiniGit
            </div>
            <div className="mt-1 text-[11px] font-mono text-ink-muted leading-none">
              v1.0 · C++ Core
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 rounded-md text-ink-muted hover:text-ink-primary hover:bg-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="px-3 pt-4 pb-3">
        <div className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          Workspace
        </div>
        <nav aria-label="Main Navigation" className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={[
                  'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium',
                  'transition-colors duration-150 cursor-pointer select-none',
                  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender',
                  active
                    ? 'bg-lavender-soft text-ink-primary border border-lavender-border'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated/60 border border-transparent',
                ].join(' ')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={['w-4 h-4 shrink-0', active ? 'text-lavender' : 'text-ink-muted'].join(' ')}
                    strokeWidth={1.75}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'history' && (
                  <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                    {versionCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Expandable File Explorer */}
      <FileExplorer
        files={files}
        activeFilename={activeView === 'editor' ? activeFilename : null}
        dirtyFiles={dirtyFiles}
        onSelectFile={handleFileClick}
        onCreateFile={(prefix = '') => onOpenNewFileModal(prefix)}
        onRequestDeleteFile={onRequestDeleteFile}
      />

      {/* Storage Persistence Footer */}
      <div className="p-3 border-t border-border-subtle flex items-center gap-2 shrink-0">
        <Button
          variant="secondary"
          size="xs"
          icon={FolderOpen}
          onClick={onLoadProject}
          className="flex-1"
          title="Load Project Data from storage"
        >
          Load
        </Button>
        <Button
          variant="secondary"
          size="xs"
          icon={Save}
          onClick={onSaveProject}
          className="flex-1"
          title="Save Project Data to storage"
        >
          Save Data
        </Button>
      </div>
    </div>
  );

  const hasDirty = dirtyFiles.size > 0;

  return (
    <div className="h-screen w-screen flex bg-canvas text-ink-primary overflow-hidden">
      {/* Fixed Left Sidebar (Desktop) */}
      <aside className="hidden lg:block w-64 shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-black/60"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="w-64 h-full animate-mg-enter">{sidebarContent}</aside>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Repository Header */}
        <header className="h-14 px-4 sm:px-6 border-b border-border-subtle bg-sidebar/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-sm font-semibold tracking-tight text-ink-primary truncate">
                MiniGit Repository
              </h1>
              <Badge variant={hasDirty ? 'warning' : 'accent'}>
                <span
                  className={[
                    'w-1.5 h-1.5 rounded-full',
                    hasDirty ? 'bg-warn' : 'bg-lavender',
                  ].join(' ')}
                />
                {hasDirty ? `${dirtyFiles.size} Modified` : 'Synced'}
              </Badge>
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 pr-2 border-r border-border-subtle">
              <Button
                variant="ghost"
                size="sm"
                icon={Undo2}
                disabled={undoCount === 0}
                onClick={onUndo}
                title="Undo last edit"
                aria-label="Undo last edit"
              >
                <span className="hidden md:inline">
                  Undo{undoCount > 0 ? ` (${undoCount})` : ''}
                </span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={Redo2}
                disabled={redoCount === 0}
                onClick={onRedo}
                title="Redo undone edit"
                aria-label="Redo undone edit"
              >
                <span className="hidden md:inline">
                  Redo{redoCount > 0 ? ` (${redoCount})` : ''}
                </span>
              </Button>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={GitCommitHorizontal}
              onClick={onOpenCommitModal}
            >
              Create Commit
            </Button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 bg-canvas">
          {children}
        </main>

        {/* Compact Bottom Status Bar */}
        <footer className="h-7 px-4 sm:px-6 border-t border-border-subtle bg-sidebar flex items-center justify-between text-[11px] text-ink-muted shrink-0">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-lavender shrink-0" />
            <span className="text-ink-secondary truncate">{statusMessage}</span>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
            {activeView === 'editor' && activeFilename && (
              <>
                <span className="hidden md:inline text-ink-secondary">
                  Ln {editorCursor.line}, Col {editorCursor.column}
                </span>
                <span className="hidden sm:inline uppercase">{activeLanguage}</span>
                <span className="hidden md:inline">UTF-8</span>
              </>
            )}
            <span>{files.length} files</span>
            <span>{versionCount} versions</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
