import React from 'react';
import {
  FileText,
  GitCommitHorizontal,
  History,
  Layers,
  Clock,
  ArrowUpRight,
  GitCompare,
  RotateCcw,
  FileCode2,
  Plus,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Panel,
  PanelHeader,
  StatCard,
} from '../ui';

const ACTIVITY_META = {
  commit: { label: 'Commit', variant: 'accent' },
  edit: { label: 'Edit', variant: 'neutral' },
  restore: { label: 'Restore', variant: 'warning' },
  undo: { label: 'Undo', variant: 'neutral' },
  redo: { label: 'Redo', variant: 'neutral' },
  create: { label: 'New File', variant: 'added' },
};

export function DashboardView({
  files,
  versions,
  activities,
  dirtyFiles,
  undoCount,
  redoCount,
  onOpenNewFileModal,
  onSelectFile,
  onNavigate,
  onInspectVersion,
  onCompareLatest,
  onRequestRestoreVersion,
}) {
  const recentVersions = [...versions].slice(-5).reverse();
  const latestVersion = recentVersions[0] ?? null;
  const uniqueCommittedFiles = new Set(versions.map((v) => v.filename)).size;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Repository Overview Header Card */}
      <section className="bg-surface border border-border-subtle rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-ink-primary">
              Repository Overview
            </h2>
            <Badge variant={dirtyFiles.size > 0 ? 'warning' : 'accent'}>
              {dirtyFiles.size > 0
                ? `${dirtyFiles.size} uncommitted edit(s)`
                : 'Working tree clean'}
            </Badge>
          </div>
          <p className="text-[13px] text-ink-secondary max-w-2xl leading-relaxed">
            Manage workspace files, commit immutable snapshots to your singly linked list
            history, inspect LCS diffs, and step across Undo/Redo stacks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" icon={Plus} onClick={onOpenNewFileModal}>
            New File
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={FileCode2}
            onClick={() => onNavigate('editor')}
          >
            Open Editor
          </Button>
        </div>
      </section>

      {/* Compact Statistics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Tracked Files"
          value={files.length}
          hint={
            dirtyFiles.size > 0
              ? `${dirtyFiles.size} file(s) with unsaved edits`
              : `${uniqueCommittedFiles} committed in history`
          }
          icon={FileText}
        />
        <StatCard
          label="Version Snapshots"
          value={versions.length}
          hint={
            latestVersion
              ? `Latest: v${latestVersion.versionId} (${latestVersion.filename})`
              : 'No commits recorded yet'
          }
          icon={GitCommitHorizontal}
          accent
        />
        <StatCard
          label="Undo / Redo States"
          value={undoCount + redoCount}
          hint={`${undoCount} undo · ${redoCount} redo available`}
          icon={Layers}
        />
      </section>

      {/* Balanced Main Sections */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Activity */}
        <Panel className="xl:col-span-5">
          <PanelHeader
            icon={Clock}
            title="Recent Activity"
            subtitle="Workspace edits, commits & stack transitions"
            actions={
              <Button
                variant="ghost"
                size="xs"
                iconRight={ArrowUpRight}
                onClick={() => onNavigate('stacks')}
              >
                Stacks
              </Button>
            }
          />

          <div className="divide-y divide-border-subtle/70">
            {activities.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No recent activity"
                description="Create or edit a file in the Code Editor to record activity."
              />
            ) : (
              activities.slice(0, 6).map((item) => {
                const meta = ACTIVITY_META[item.type] ?? ACTIVITY_META.edit;
                return (
                  <div
                    key={item.id}
                    className="px-4 sm:px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-elevated/35 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        <span className="text-[13px] font-medium text-ink-primary truncate">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary truncate">{item.detail}</p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-ink-muted whitespace-nowrap pt-0.5">
                      {item.timestamp.slice(11, 16)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </Panel>

        {/* Version History Preview */}
        <Panel className="xl:col-span-7">
          <PanelHeader
            icon={History}
            title="Version History"
            subtitle="Latest immutable snapshots in VersionHistory"
            actions={
              <div className="flex items-center gap-1.5">
                {versions.length >= 2 && (
                  <Button
                    variant="ghost"
                    size="xs"
                    icon={GitCompare}
                    onClick={onCompareLatest}
                  >
                    Compare Latest
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="xs"
                  iconRight={ArrowUpRight}
                  onClick={() => onNavigate('history')}
                >
                  View All
                </Button>
              </div>
            }
          />

          <div className="divide-y divide-border-subtle/70">
            {recentVersions.length === 0 ? (
              <EmptyState
                icon={History}
                title="No versions committed"
                description="Use Create Commit in the header to save your first snapshot."
              />
            ) : (
              recentVersions.map((ver, index) => {
                const lineCount = ver.content ? ver.content.split('\n').length : 0;
                const isLatest = index === 0;
                return (
                  <div
                    key={ver.versionId}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-elevated/35 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2.5">
                        <Badge variant={isLatest ? 'accent' : 'neutral'} mono>
                          v{ver.versionId}
                        </Badge>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectFile(ver.filename);
                            onNavigate('editor');
                          }}
                          className="font-mono text-[13px] font-medium text-ink-primary hover:text-lavender transition-colors truncate rounded cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
                        >
                          {ver.filename}
                        </button>
                      </div>
                      {ver.message && (
                        <p className="text-xs text-ink-secondary truncate">{ver.message}</p>
                      )}
                      <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-ink-muted">
                        <span>{ver.timestamp}</span>
                        <span>·</span>
                        <span>{lineCount} line(s)</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={FileCode2}
                        onClick={() => onInspectVersion(ver.versionId)}
                      >
                        Inspect
                      </Button>
                      <Button
                        variant="secondary"
                        size="xs"
                        icon={RotateCcw}
                        onClick={() => onRequestRestoreVersion(ver)}
                      >
                        Restore
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>
      </section>
    </div>
  );
}
