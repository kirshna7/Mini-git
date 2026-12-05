import React from 'react';
import { Layers, Undo2, Redo2, FileText } from 'lucide-react';
import { Badge, Button, EmptyState, Panel, PanelHeader } from '../ui';

function StackColumn({ title, subtitle, icon: Icon, items, emptyText, actionLabel, onAction }) {
  return (
    <div className="flex flex-col min-h-0 bg-canvas/35 border border-border-subtle rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border-subtle bg-sidebar/50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className="w-4 h-4 text-lavender shrink-0" strokeWidth={1.75} />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-ink-primary truncate">{title}</h3>
            <p className="text-[11px] text-ink-muted truncate">{subtitle}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="xs"
          icon={Icon}
          disabled={items.length === 0}
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {items.length === 0 ? (
          <EmptyState
            icon={Icon}
            title="Stack Empty"
            description={emptyText}
            className="min-h-[220px]"
          />
        ) : (
          items.map((node, index) => (
            <div
              key={`${node.filename}-${index}`}
              className={[
                'p-3.5 rounded-lg border transition-colors',
                index === 0
                  ? 'bg-elevated border-lavender-border'
                  : 'bg-surface border-border-subtle',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-primary truncate">
                  {node.description}
                </span>
                {index === 0 ? (
                  <Badge variant="accent" mono>
                    TOP
                  </Badge>
                ) : (
                  <Badge variant="neutral" mono>
                    #{index + 1}
                  </Badge>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-ink-muted font-mono tabular-nums">
                <span className="flex items-center gap-1.5 truncate">
                  <FileText className="w-3 h-3 shrink-0" />
                  <span className="truncate">{node.filename}</span>
                </span>
                <span className="shrink-0">{node.content.length} chars</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StacksView({ undoStack, redoStack, onUndo, onRedo }) {
  return (
    <Panel className="h-full">
      <PanelHeader
        icon={Layers}
        title="Undo / Redo LIFO Stacks"
        subtitle="Live inspection of ActionStack linked-list nodes (O(1) push / pop)"
      />

      <div className="flex-1 min-h-0 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <StackColumn
          title="Undo Stack (Past States)"
          subtitle={`${undoStack.length} state(s) stored`}
          icon={Undo2}
          items={undoStack}
          emptyText="Edits and restores will push previous file states onto this stack."
          actionLabel="Pop & Undo"
          onAction={onUndo}
        />

        <StackColumn
          title="Redo Stack (Undone States)"
          subtitle={`${redoStack.length} state(s) stored`}
          icon={Redo2}
          items={redoStack}
          emptyText="Undoing an edit moves states here. New edits clear this stack."
          actionLabel="Pop & Redo"
          onAction={onRedo}
        />
      </div>
    </Panel>
  );
}
