import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  FileCode2,
  GitCommitHorizontal,
  Save,
  PlusCircle,
  Loader2,
  X,
} from 'lucide-react';
import { Badge, Button, EmptyState, Kbd, Panel, SegmentedControl } from '../ui';

export function inferLanguage(filename = '') {
  const ext = filename.split('.').pop()?.toLowerCase();
  const map = {
    cpp: 'cpp',
    cc: 'cpp',
    h: 'cpp',
    hpp: 'cpp',
    c: 'c',
    js: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    json: 'json',
    md: 'markdown',
    py: 'python',
    txt: 'plaintext',
  };
  return map[ext] || 'plaintext';
}

function handleEditorBeforeMount(monaco) {
  monaco.editor.defineTheme('minigit-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6B7280', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'B6A8F8' },
      { token: 'string', foreground: '98D4BB' },
      { token: 'number', foreground: 'F6C987' },
      { token: 'type', foreground: '93C5FD' },
    ],
    colors: {
      'editor.background': '#1B1D23',
      'editor.foreground': '#E6E8EE',
      'editor.lineHighlightBackground': '#22252D',
      'editorLineNumber.foreground': '#4E5463',
      'editorLineNumber.activeForeground': '#9D8DF1',
      'editorCursor.foreground': '#9D8DF1',
      'editor.selectionBackground': '#9D8DF130',
      'editorIndentGuide.background1': '#262932',
      'editorIndentGuide.activeBackground1': '#3A3F4E',
    },
  });
}

export function EditorView({
  openTabs,
  activeFile,
  draftContent,
  dirtyFiles,
  commitNotice = '',
  onSelectTab,
  onRequestCloseTab,
  onChangeDraft,
  onSaveEdit,
  onCommitVersion,
  onOpenNewFileModal,
  onCursorChange,
}) {
  const [editMode, setEditMode] = useState('replace');
  const saveActionRef = useRef(null);

  const isDirty = activeFile ? dirtyFiles.has(activeFile.name) : false;

  saveActionRef.current = () => {
    if (!activeFile) return;
    if (isDirty || editMode === 'append') {
      onSaveEdit(activeFile.name, draftContent, editMode === 'append');
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (!activeFile) return;
        e.preventDefault();
        saveActionRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFile]);

  const handleEditorMount = (editor) => {
    editor.onDidChangeCursorPosition((e) => {
      onCursorChange?.({
        line: e.position.lineNumber,
        column: e.position.column,
      });
    });
  };

  const language = activeFile ? inferLanguage(activeFile.name) : 'plaintext';

  return (
    <Panel className="h-full">
      {/* File Tabs Strip */}
      <div className="flex items-center bg-sidebar border-b border-border-subtle overflow-x-auto shrink-0 min-h-[38px]">
        {openTabs.length === 0 ? (
          <div className="px-4 py-2 text-xs text-ink-muted font-mono">No open tabs</div>
        ) : (
          openTabs.map((tabName) => {
            const active = activeFile?.name === tabName;
            const tabDirty = dirtyFiles.has(tabName);
            const shortName = tabName.split('/').pop();

            return (
              <div
                key={tabName}
                className={[
                  'group flex items-center gap-2 pl-3 pr-2 py-2 border-r border-border-subtle shrink-0',
                  'transition-colors duration-150 select-none',
                  active
                    ? 'bg-surface text-ink-primary border-t-2 border-t-lavender'
                    : 'bg-sidebar/70 text-ink-secondary hover:text-ink-primary hover:bg-elevated/50 border-t-2 border-t-transparent',
                ].join(' ')}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tabName)}
                  title={tabName}
                  className="flex items-center gap-1.5 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
                >
                  <FileCode2
                    className={[
                      'w-3.5 h-3.5 shrink-0',
                      active ? 'text-lavender' : 'text-ink-muted',
                    ].join(' ')}
                    strokeWidth={1.75}
                  />
                  <span className="font-mono text-xs">{shortName}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestCloseTab(tabName);
                  }}
                  title={tabDirty ? 'Unsaved changes — Click to close' : `Close ${shortName}`}
                  aria-label={`Close ${shortName}`}
                  className="w-4 h-4 rounded flex items-center justify-center text-ink-muted hover:text-ink-primary hover:bg-elevated cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
                >
                  {tabDirty ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-warn group-hover:hidden" />
                      <X className="w-3 h-3 hidden group-hover:block" strokeWidth={1.75} />
                    </>
                  ) : (
                    <X
                      className="w-3 h-3 opacity-60 group-hover:opacity-100"
                      strokeWidth={1.75}
                    />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      {!activeFile ? (
        <EmptyState
          icon={FileCode2}
          title="No open file"
          description="Select a file from the left Explorer or create a new file to start editing."
          action={
            <Button variant="primary" size="sm" icon={PlusCircle} onClick={onOpenNewFileModal}>
              Create New File
            </Button>
          }
          className="flex-1"
        />
      ) : (
        <>
          {/* Compact IDE Action Bar */}
          <div className="px-4 py-2 border-b border-border-subtle bg-sidebar/40 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-mono text-xs text-ink-secondary truncate">
                {activeFile.name}
              </span>
              {isDirty ? (
                <Badge variant="warning">Unsaved Changes</Badge>
              ) : (
                <Badge variant="neutral">Saved</Badge>
              )}
              {commitNotice && <Badge variant="warning">{commitNotice}</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <SegmentedControl
                size="xs"
                value={editMode}
                onChange={setEditMode}
                options={[
                  { value: 'replace', label: 'Replace' },
                  { value: 'append', label: 'Append' },
                ]}
              />

              <Button
                variant="secondary"
                size="sm"
                icon={Save}
                disabled={!isDirty && editMode === 'replace'}
                onClick={() => onSaveEdit(activeFile.name, draftContent, editMode === 'append')}
              >
                <span>Save</span>
                <Kbd className="ml-1 hidden sm:inline-flex">⌘S</Kbd>
              </Button>

              <Button
                variant="primary"
                size="sm"
                icon={GitCommitHorizontal}
                onClick={() => onCommitVersion(activeFile.name)}
              >
                Commit
              </Button>
            </div>
          </div>

          {/* Central Monaco Editor */}
          <div className="flex-1 min-h-0 bg-surface">
            <Editor
              height="100%"
              path={activeFile.name}
              language={language}
              value={draftContent}
              theme="minigit-dark"
              beforeMount={handleEditorBeforeMount}
              onMount={handleEditorMount}
              onChange={(val) => onChangeDraft(val ?? '')}
              loading={
                <div className="h-full flex items-center justify-center gap-2 text-xs text-ink-muted font-mono">
                  <Loader2 className="w-4 h-4 text-lavender animate-spin" />
                  <span>Loading Monaco Editor...</span>
                </div>
              }
              options={{
                fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                fontSize: 13,
                lineHeight: 22,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                padding: { top: 16, bottom: 16 },
                renderLineHighlight: 'line',
                smoothScrolling: true,
                cursorBlinking: 'smooth',
                automaticLayout: true,
                bracketPairColorization: { enabled: true },
              }}
            />
          </div>
        </>
      )}
    </Panel>
  );
}
