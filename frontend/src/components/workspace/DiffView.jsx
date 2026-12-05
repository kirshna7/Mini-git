import React, { useMemo, useState } from 'react';
import {
  GitCompare,
  ArrowLeftRight,
  Columns2,
  AlignJustify,
  CheckCircle2,
  FileCode2,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Panel,
  PanelHeader,
  SegmentedControl,
  Select,
} from '../ui';

/**
 * Formats precomputed C++ LCS DiffLine items into synchronized side-by-side rows
 * for display without performing any diffing or LCS computation in JavaScript.
 */
function formatSideBySideRows(diffLines) {
  const rows = [];
  let i = 0;

  while (i < diffLines.length) {
    const current = diffLines[i];

    if (current.op === ' ') {
      rows.push({ left: current, right: current });
      i++;
      continue;
    }

    const removed = [];
    const added = [];
    while (i < diffLines.length && diffLines[i].op !== ' ') {
      if (diffLines[i].op === '-') removed.push(diffLines[i]);
      else added.push(diffLines[i]);
      i++;
    }

    const maxLen = Math.max(removed.length, added.length);
    for (let k = 0; k < maxLen; k++) {
      rows.push({
        left: removed[k] ?? null,
        right: added[k] ?? null,
      });
    }
  }

  return rows;
}

function normalizeLine(item) {
  return {
    op: item.operation ?? item.op,
    text: item.text,
    v1: item.lineNumberV1 > 0 ? item.lineNumberV1 : null,
    v2: item.lineNumberV2 > 0 ? item.lineNumberV2 : null,
  };
}

export function DiffView({
  versions,
  baseId,
  targetId,
  onChangeBase,
  onChangeTarget,
  backendDiff = null,
  diffError = '',
  isLoading = false,
}) {
  const [layoutMode, setLayoutMode] = useState('split');

  const v1 = versions.find((v) => v.versionId === Number(baseId));
  const v2 = versions.find((v) => v.versionId === Number(targetId));

  const diffLines = useMemo(() => {
    if (!backendDiff?.lines) return null;
    return backendDiff.lines.map(normalizeLine);
  }, [backendDiff]);

  const stats = useMemo(() => {
    if (!backendDiff) {
      return {
        added: 0,
        removed: 0,
        unchanged: 0,
        linesV1: 0,
        linesV2: 0,
        identical: false,
      };
    }
    return {
      added: backendDiff.addedCount ?? 0,
      removed: backendDiff.removedCount ?? 0,
      unchanged: backendDiff.unchangedCount ?? 0,
      linesV1: backendDiff.linesV1 ?? 0,
      linesV2: backendDiff.linesV2 ?? 0,
      identical: Boolean(backendDiff.identical),
    };
  }, [backendDiff]);

  const sideBySideRows = useMemo(() => {
    if (!diffLines) return [];
    return formatSideBySideRows(diffLines);
  }, [diffLines]);

  const options = versions.map((v) => ({
    value: String(v.versionId),
    label: `v${v.versionId} · ${v.filename}`,
  }));

  return (
    <Panel className="h-full">
      <PanelHeader
        icon={GitCompare}
        title="Compare Versions"
        subtitle="Live C++ Longest Common Subsequence (LCS) comparison engine"
        actions={
          versions.length >= 2 && (
            <>
              <SegmentedControl
                size="xs"
                value={layoutMode}
                onChange={setLayoutMode}
                options={[
                  { value: 'split', label: 'Side-by-Side', icon: Columns2 },
                  { value: 'unified', label: 'Unified', icon: AlignJustify },
                ]}
              />

              <div className="flex items-center gap-1.5">
                <Select
                  aria-label="Base Version"
                  value={String(baseId ?? '')}
                  onChange={(e) => onChangeBase(Number(e.target.value))}
                  options={options}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={ArrowLeftRight}
                  onClick={() => {
                    onChangeBase(targetId);
                    onChangeTarget(baseId);
                  }}
                  title="Swap base and target versions"
                  aria-label="Swap base and target versions"
                />
                <Select
                  aria-label="Target Version"
                  value={String(targetId ?? '')}
                  onChange={(e) => onChangeTarget(Number(e.target.value))}
                  options={options}
                />
              </div>
            </>
          )
        }
      />

      {isLoading ? (
        <EmptyState
          loading
          title="Computing LCS Diff"
          description="Running line-by-line comparison via MiniGit C++ engine..."
          className="flex-1"
        />
      ) : versions.length < 2 || !v1 || !v2 ? (
        <EmptyState
          icon={GitCompare}
          title="At least 2 versions required"
          description="Commit two versions to compare their line-by-line differences side by side."
          className="flex-1"
        />
      ) : diffError ? (
        <EmptyState
          icon={GitCompare}
          title="Unable to compute comparison"
          description={diffError}
          className="flex-1"
        />
      ) : !diffLines ? (
        <EmptyState
          icon={GitCompare}
          title="Select two versions to compare"
          description="Choose Base and Target versions above to run the C++ LCS diff."
          className="flex-1"
        />
      ) : (
        <>
          {/* Comparison Summary */}
          <div className="px-4 sm:px-5 py-3 border-b border-border-subtle bg-sidebar/45 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {stats.identical ? (
                <Badge variant="added">
                  <CheckCircle2 className="w-3 h-3" />
                  Identical
                </Badge>
              ) : (
                <Badge variant="accent">Changes Detected</Badge>
              )}

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-ink-secondary">
                <span className="inline-flex items-center gap-1 text-ink-primary">
                  <FileCode2 className="w-3.5 h-3.5 text-ink-muted" />
                  v{v1.versionId} ({v1.filename})
                </span>
                <span className="text-ink-muted">→</span>
                <span className="inline-flex items-center gap-1 text-ink-primary">
                  v{v2.versionId} ({v2.filename})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[11px] font-mono tabular-nums text-ink-muted mr-1">
                {stats.linesV1} → {stats.linesV2} lines
              </span>
              <Badge variant="added" mono>
                +{stats.added} added
              </Badge>
              <Badge variant="removed" mono>
                -{stats.removed} removed
              </Badge>
              <Badge variant="neutral" mono>
                {stats.unchanged} unchanged
              </Badge>
            </div>
          </div>

          {/* Side-by-Side or Unified Diff Body */}
          {layoutMode === 'split' ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-canvas/40">
              <div className="hidden md:grid md:grid-cols-2 border-b border-border-subtle bg-sidebar/60 text-[11px] font-mono text-ink-secondary shrink-0">
                <div className="px-4 py-2 border-r border-border-subtle flex items-center justify-between gap-2 truncate">
                  <span className="truncate">
                    Base · <strong className="text-ink-primary font-medium">v{v1.versionId}</strong>{' '}
                    ({v1.filename})
                  </span>
                  <span className="text-ink-muted tabular-nums shrink-0">{v1.timestamp}</span>
                </div>
                <div className="px-4 py-2 flex items-center justify-between gap-2 truncate">
                  <span className="truncate">
                    Target · <strong className="text-ink-primary font-medium">v{v2.versionId}</strong>{' '}
                    ({v2.filename})
                  </span>
                  <span className="text-ink-muted tabular-nums shrink-0">{v2.timestamp}</span>
                </div>
              </div>

              <div className="flex-1 overflow-auto font-mono text-xs leading-6 tabular-nums">
                {sideBySideRows.map((row, idx) => {
                  const left = row.left;
                  const right = row.right;
                  const isRemoved = left?.op === '-';
                  const isAdded = right?.op === '+';

                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 md:grid-cols-2 border-b border-border-subtle/40"
                    >
                      <div
                        className={[
                          'flex items-stretch md:border-r border-border-subtle/70 min-w-0',
                          isRemoved
                            ? 'bg-diff-del-bg text-diff-del border-l-2 border-l-diff-del'
                            : left
                              ? 'text-ink-secondary hover:bg-elevated/30'
                              : 'bg-sidebar/35 text-ink-muted/30 hidden md:flex',
                        ].join(' ')}
                      >
                        <span className="w-11 px-2 py-0.5 text-right text-ink-muted select-none border-r border-border-subtle/50 shrink-0">
                          {left?.v1 ?? ''}
                        </span>
                        <span className="w-6 text-center py-0.5 select-none font-semibold shrink-0">
                          {isRemoved ? '-' : ''}
                        </span>
                        <pre className="py-0.5 pr-3 whitespace-pre-wrap break-all flex-1 min-w-0">
                          {left ? left.text || ' ' : ' '}
                        </pre>
                      </div>

                      <div
                        className={[
                          'flex items-stretch min-w-0',
                          isAdded
                            ? 'bg-diff-add-bg text-diff-add border-l-2 border-l-diff-add'
                            : right
                              ? 'text-ink-secondary hover:bg-elevated/30'
                              : 'bg-sidebar/35 text-ink-muted/30 hidden md:flex',
                        ].join(' ')}
                      >
                        <span className="w-11 px-2 py-0.5 text-right text-ink-muted select-none border-r border-border-subtle/50 shrink-0">
                          {right?.v2 ?? ''}
                        </span>
                        <span className="w-6 text-center py-0.5 select-none font-semibold shrink-0">
                          {isAdded ? '+' : ''}
                        </span>
                        <pre className="py-0.5 pr-3 whitespace-pre-wrap break-all flex-1 min-w-0">
                          {right ? right.text || ' ' : ' '}
                        </pre>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-auto font-mono text-xs leading-6 tabular-nums bg-canvas/40">
              {diffLines.map((line, idx) => {
                const rowClass =
                  line.op === '+'
                    ? 'bg-diff-add-bg text-diff-add border-l-2 border-l-diff-add'
                    : line.op === '-'
                      ? 'bg-diff-del-bg text-diff-del border-l-2 border-l-diff-del'
                      : 'text-ink-secondary hover:bg-elevated/40';

                return (
                  <div
                    key={idx}
                    className={['flex items-stretch border-b border-border-subtle/40', rowClass].join(
                      ' '
                    )}
                  >
                    <span className="w-11 px-2 py-0.5 text-right text-ink-muted select-none border-r border-border-subtle/60 shrink-0">
                      {line.v1 ?? ''}
                    </span>
                    <span className="w-11 px-2 py-0.5 text-right text-ink-muted select-none border-r border-border-subtle/60 shrink-0">
                      {line.v2 ?? ''}
                    </span>
                    <span className="w-7 text-center py-0.5 select-none font-semibold shrink-0">
                      {line.op}
                    </span>
                    <pre className="py-0.5 pr-4 whitespace-pre-wrap break-all flex-1 min-w-0">
                      {line.text || ' '}
                    </pre>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
