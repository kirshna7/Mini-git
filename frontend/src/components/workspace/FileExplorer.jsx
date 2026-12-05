import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileCode2,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button, EmptyState } from '../ui';

function buildTree(files) {
  const root = { folders: {}, files: [] };

  for (const file of files) {
    const parts = file.name.split('/').filter(Boolean);
    if (parts.length <= 1) {
      root.files.push({ label: file.name, fullPath: file.name });
      continue;
    }

    let cursor = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const folderName = parts[i];
      if (!cursor.folders[folderName]) {
        cursor.folders[folderName] = {
          name: folderName,
          path: parts.slice(0, i + 1).join('/'),
          folders: {},
          files: [],
        };
      }
      cursor = cursor.folders[folderName];
    }
    cursor.files.push({
      label: parts[parts.length - 1],
      fullPath: file.name,
    });
  }

  return root;
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (['cpp', 'cc', 'c', 'h', 'hpp', 'js', 'jsx', 'ts', 'tsx', 'py'].includes(ext)) {
    return FileCode2;
  }
  return FileText;
}

export function FileExplorer({
  files,
  activeFilename,
  dirtyFiles,
  onSelectFile,
  onCreateFile,
  onRequestDeleteFile,
}) {
  const [expandedFolders, setExpandedFolders] = useState(() => new Set(['src', 'docs']));

  const tree = useMemo(() => buildTree(files), [files]);

  const toggleFolder = (folderPath) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const renderFileRow = (item, depth = 0) => {
    const isActive = item.fullPath === activeFilename;
    const isDirty = dirtyFiles.has(item.fullPath);
    const Icon = getFileIcon(item.label);

    return (
      <div
        key={item.fullPath}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        className={[
          'group flex items-center justify-between gap-1.5 pr-1.5 py-1 rounded-md',
          'transition-colors duration-150',
          isActive
            ? 'bg-elevated text-ink-primary border border-border-default/80'
            : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated/50 border border-transparent',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => onSelectFile(item.fullPath)}
          className="flex-1 min-w-0 flex items-center gap-2 py-0.5 text-left rounded cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
        >
          <Icon
            className={['w-3.5 h-3.5 shrink-0', isActive ? 'text-lavender' : 'text-ink-muted'].join(
              ' '
            )}
            strokeWidth={1.75}
          />
          <span className="font-mono text-xs truncate">{item.label}</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isDirty && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-warn shrink-0"
              title="Unsaved changes"
            />
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDeleteFile(item.fullPath);
            }}
            title={`Delete ${item.fullPath}`}
            aria-label={`Delete ${item.fullPath}`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded text-ink-muted hover:text-diff-del hover:bg-diff-del-bg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
          >
            <Trash2 className="w-3 h-3" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    );
  };

  const renderFolder = (folder, depth = 0) => {
    const isOpen = expandedFolders.has(folder.path);
    const subFolders = Object.values(folder.folders).sort((a, b) => a.name.localeCompare(b.name));
    const folderFiles = [...folder.files].sort((a, b) => a.label.localeCompare(b.label));

    return (
      <div key={folder.path}>
        <div
          style={{ paddingLeft: `${depth * 14 + 6}px` }}
          className="group flex items-center justify-between gap-1 pr-1.5 py-1 rounded-md text-ink-secondary hover:text-ink-primary hover:bg-elevated/40 transition-colors"
        >
          <button
            type="button"
            onClick={() => toggleFolder(folder.path)}
            aria-expanded={isOpen}
            className="flex-1 min-w-0 flex items-center gap-1.5 py-0.5 text-left rounded cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
            )}
            {isOpen ? (
              <FolderOpen className="w-3.5 h-3.5 text-lavender/80 shrink-0" strokeWidth={1.75} />
            ) : (
              <Folder className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} />
            )}
            <span className="font-mono text-xs truncate">{folder.name}</span>
          </button>

          <button
            type="button"
            onClick={() => onCreateFile(`${folder.path}/`)}
            title={`New file in ${folder.path}/`}
            aria-label={`New file in ${folder.path}/`}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-elevated transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
          >
            <Plus className="w-3 h-3" strokeWidth={1.75} />
          </button>
        </div>

        {isOpen && (
          <div className="space-y-0.5">
            {subFolders.map((sub) => renderFolder(sub, depth + 1))}
            {folderFiles.map((file) => renderFileRow(file, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const topFolders = Object.values(tree.folders).sort((a, b) => a.name.localeCompare(b.name));
  const rootFiles = [...tree.files].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="flex-1 min-h-0 flex flex-col px-3 pt-2.5 pb-3 border-t border-border-subtle/70">
      <div className="px-1.5 mb-2 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          Explorer ({files.length})
        </span>
        <Button
          variant="ghost"
          size="xs"
          icon={Plus}
          onClick={() => onCreateFile('')}
          title="Create New File"
        >
          New
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
        {files.length === 0 ? (
          <EmptyState
            compact
            icon={FileText}
            title="No workspace files"
            description="Create a file to begin tracking versions."
            action={
              <Button variant="secondary" size="xs" icon={Plus} onClick={() => onCreateFile('')}>
                Create File
              </Button>
            }
          />
        ) : (
          <>
            {topFolders.map((folder) => renderFolder(folder, 0))}
            {rootFiles.map((file) => renderFileRow(file, 0))}
          </>
        )}
      </div>
    </div>
  );
}
