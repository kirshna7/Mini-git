import React, { useEffect, useMemo, useState } from 'react';
import {
  History,
  Search,
  RotateCcw,
  GitCompare,
  Clock,
  FileCode2,
  GitCommitHorizontal,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Panel,
  PanelHeader,
  Select,
} from '../ui';

export function HistoryView({
  versions,
  allVersions = null,
  allVersionsCount,
  searchType,
  query,
  sortBy,
  onChangeSearchType,
  onChangeQuery,
  onChangeSortBy,
  onClearSearch,
  historyNotice = null,
  isLoading = false,
  initialSelectedId = null,
  onRequestRestoreVersion,
  onRequestDeleteVersion,
  onCompareVersion,
}) {
  const sourceForLatest = allVersions ?? versions;

  const latestOverallId = useMemo(() => {
    if (sourceForLatest.length === 0) return null;
    return sourceForLatest.reduce((max, v) => Math.max(max, v.versionId), sourceForLatest[0].versionId);
  }, [sourceForLatest]);

  const latestIdByFile = useMemo(() => {
    const map = {};
    for (const v of sourceForLatest) {
      if (!map[v.filename] || v.versionId > map[v.filename]) {
        map[v.filename] = v.versionId;
      }
    }
    return map;
  }, [sourceForLatest]);

  const [selectedId, setSelectedId] = useState(initialSelectedId ?? latestOverallId);

  useEffect(() => {
    if (initialSelectedId != null) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const selectedVersion =
    versions.find((v) => v.versionId === selectedId) ?? versions[0] ?? null;

  const isSelectedCurrentForFile = selectedVersion
    ? latestIdByFile[selectedVersion.filename] === selectedVersion.versionId
    : false;
  const isSelectedLatestOverall = selectedVersion
    ? selectedVersion.versionId === latestOverallId
    : false;

  const selectedLines = selectedVersion ? selectedVersion.content.split('\n') : [];
  const totalCount = allVersionsCount ?? versions.length;

  return (
    <Panel className="h-full">
      <PanelHeader
        icon={History}
        title="Version History"
        subtitle={`${totalCount} snapshot(s) · C++ Singly Linked List`}
        actions={
          <>
            {historyNotice && (
              <Badge variant={historyNotice.type === 'error' ? 'removed' : 'added'}>
                {historyNotice.text}
              </Badge>
            )}
            <Select
              aria-label="Search criteria"
              value={searchType}
              onChange={(e) => onChangeSearchType(e.target.value)}
              options={[
                { value: 'filename', label: 'By Filename' },
                { value: 'id', label: 'By Version ID' },
                { value: 'keyword', label: 'By Keyword' },
              ]}
            />
            <Input
              icon={Search}
              value={query}
              onChange={(e) => onChangeQuery(e.target.value)}
              onClear={onClearSearch}
              placeholder={`Search ${searchType}...`}
              className="w-44 sm:w-48"
            />
            <Select
              aria-label="Sort versions"
              value={sortBy}
              onChange={(e) => onChangeSortBy(e.target.value)}
              options={[
                { value: 'id-desc', label: 'Sort: ID Desc' },
                { value: 'id-asc', label: 'Sort: ID Asc' },
                { value: 'time-desc', label: 'Sort: Newest' },
                { value: 'time-asc', label: 'Sort: Oldest' },
              ]}
            />
          </>
        }
      />

      {isLoading ? (
        <EmptyState
          loading
          title="Querying Version History"
          description="Running search & Bubble Sort on C++ VersionHistory..."
          className="flex-1"
        />
      ) : totalCount === 0 ? (
        <EmptyState
          icon={History}
          title="No versions recorded yet"
          description="Use Create Commit in the header to save your first file snapshot."
          className="flex-1"
        />
      ) : versions.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching versions"
          description={`No commits matched "${query}" under ${searchType} search.`}
          action={
            <Button variant="secondary" size="sm" onClick={onClearSearch}>
              Clear Search
            </Button>
          }
          className="flex-1"
        />
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Vertical Commit Timeline */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-border-subtle overflow-y-auto p-4 sm:p-5 bg-sidebar/25">
            <div className="relative pl-6 space-y-3">
              <div
                aria-hidden="true"
                className="absolute left-[9px] top-3 bottom-3 w-px bg-border-subtle"
              />

              {versions.map((ver) => {
                const active = selectedVersion?.versionId === ver.versionId;
                const isLatestOverall = ver.versionId === latestOverallId;
                const isCurrentForFile = latestIdByFile[ver.filename] === ver.versionId;
                const commitTitle = `Snapshot of ${ver.filename}`;

                return (
                  <div key={ver.versionId} className="relative">
                    <span
                      aria-hidden="true"
                      className={[
                        'absolute -left-6 top-4 w-[19px] h-[19px] rounded-full flex items-center justify-center transition-colors duration-150',
                        isLatestOverall
                          ? 'bg-lavender/20 border border-lavender'
                          : active
                            ? 'bg-elevated border border-lavender'
                            : 'bg-surface border border-border-default',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'w-2 h-2 rounded-full',
                          isLatestOverall
                            ? 'bg-lavender'
                            : isCurrentForFile
                              ? 'bg-lavender/70'
                              : active
                                ? 'bg-ink-primary'
                                : 'bg-ink-muted/60',
                        ].join(' ')}
                      />
                    </span>

                    <div
                      className={[
                        'group relative rounded-xl border transition-colors duration-150',
                        active
                          ? 'bg-elevated border-lavender-border'
                          : isCurrentForFile
                            ? 'bg-surface border-border-default hover:border-[#3f4454]'
                            : 'bg-canvas/45 border-border-subtle hover:bg-surface/70 hover:border-border-default',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(ver.versionId)}
                        className="w-full text-left p-3.5 pr-10 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge
                              variant={isLatestOverall || isCurrentForFile ? 'accent' : 'neutral'}
                              mono
                            >
                              v{ver.versionId}
                            </Badge>
                            {isLatestOverall ? (
                              <Badge variant="accent">HEAD · Current</Badge>
                            ) : isCurrentForFile ? (
                              <Badge variant="neutral">Latest for file</Badge>
                            ) : (
                              <span className="text-[11px] text-ink-muted">Previous</span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-ink-muted shrink-0">
                            {ver.timestamp.slice(11, 16)}
                          </span>
                        </div>

                        <p
                          className={[
                            'mt-2 text-[13px] font-medium leading-snug truncate',
                            isCurrentForFile || active ? 'text-ink-primary' : 'text-ink-secondary',
                          ].join(' ')}
                        >
                          {commitTitle}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-ink-muted">
                          <span className="flex items-center gap-1.5 truncate">
                            <FileCode2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                            <span className="truncate">{ver.filename}</span>
                          </span>
                          <span className="shrink-0">{ver.timestamp.slice(0, 10)}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isCurrentForFile}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestDeleteVersion?.(ver);
                        }}
                        title={
                          isCurrentForFile
                            ? 'Cannot delete the currently active/latest version'
                            : `Delete Version ${ver.versionId}`
                        }
                        aria-label={`Delete Version ${ver.versionId}`}
                        className={[
                          'absolute right-2.5 top-3 p-1.5 rounded-md transition-colors',
                          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender',
                          isCurrentForFile
                            ? 'opacity-25 text-ink-muted cursor-not-allowed'
                            : 'opacity-65 group-hover:opacity-100 text-ink-muted hover:text-diff-del hover:bg-diff-del-bg cursor-pointer',
                        ].join(' ')}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Version Details & Snapshot Viewer */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-canvas/35">
            {selectedVersion && (
              <>
                <div className="p-5 border-b border-border-subtle bg-sidebar/35 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={isSelectedCurrentForFile ? 'accent' : 'neutral'}
                          mono
                        >
                          Version {selectedVersion.versionId}
                        </Badge>
                        {isSelectedLatestOverall ? (
                          <Badge variant="accent">Current Repository HEAD</Badge>
                        ) : isSelectedCurrentForFile ? (
                          <Badge variant="accent">Current File Version</Badge>
                        ) : (
                          <Badge variant="neutral">Previous Version</Badge>
                        )}
                      </div>
                      <h3 className="text-base font-semibold tracking-tight text-ink-primary leading-snug">
                        Snapshot of {selectedVersion.filename}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {totalCount >= 2 && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={GitCompare}
                          onClick={() => onCompareVersion?.(selectedVersion.versionId)}
                        >
                          Compare
                        </Button>
                      )}

                      {isSelectedCurrentForFile ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={CheckCircle2}
                          disabled
                          title="This is already the latest committed version for this file"
                        >
                          Current Version
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={RotateCcw}
                          onClick={() => onRequestRestoreVersion?.(selectedVersion)}
                        >
                          Restore Previous Version
                        </Button>
                      )}

                      <Button
                        variant="danger"
                        size="sm"
                        icon={Trash2}
                        disabled={isSelectedCurrentForFile}
                        onClick={() => onRequestDeleteVersion?.(selectedVersion)}
                        title={
                          isSelectedCurrentForFile
                            ? 'Cannot delete the currently active/latest version'
                            : `Delete Version ${selectedVersion.versionId}`
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  {/* Metadata Strip */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <FileCode2 className="w-3.5 h-3.5 text-lavender" strokeWidth={1.75} />
                      {selectedVersion.filename}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} />
                      {selectedVersion.timestamp}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-ink-muted">
                      <GitCommitHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} />
                      {selectedLines.length} line(s) · {selectedVersion.content.length} chars
                    </span>
                  </div>
                </div>

                {/* Line-Numbered Snapshot Content */}
                <div className="flex-1 overflow-auto p-5">
                  <div className="rounded-xl border border-border-subtle bg-surface overflow-hidden">
                    <div className="px-4 py-2 border-b border-border-subtle bg-sidebar/50 flex items-center justify-between text-[11px] font-mono text-ink-muted">
                      <span>Snapshot Preview</span>
                      <span>Read-only</span>
                    </div>
                    <div className="overflow-x-auto py-2 font-mono text-xs leading-6 tabular-nums">
                      {selectedLines.map((lineText, idx) => (
                        <div
                          key={idx}
                          className="flex items-stretch px-2 hover:bg-elevated/40 transition-colors"
                        >
                          <span className="w-10 pr-3 text-right text-ink-muted/70 select-none shrink-0">
                            {idx + 1}
                          </span>
                          <pre className="text-ink-primary whitespace-pre flex-1">
                            {lineText || ' '}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
