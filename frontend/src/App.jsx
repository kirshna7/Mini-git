import React, { useCallback, useEffect, useState } from 'react';
import { GitCommitHorizontal, KeyRound, RotateCcw, Save, Trash2 } from 'lucide-react';
import { minigitApi } from './api/minigitApi';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/workspace/DashboardView';
import { EditorView, inferLanguage } from './components/workspace/EditorView';
import { HistoryView } from './components/workspace/HistoryView';
import { DiffView } from './components/workspace/DiffView';
import { StacksView } from './components/workspace/StacksView';
import { Badge, Button, Input, Modal, Select } from './components/ui';

function formatNow() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function validateFilePath(rawPath) {
  const trimmed = rawPath.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.endsWith('/')) {
    return 'Enter a valid filename (e.g. src/helper.h).';
  }
  if (/[<>:"|?*]/.test(trimmed)) {
    return 'Filename cannot contain < > : " | ? * characters.';
  }
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('../') || trimmed.includes('..\\')) {
    return 'Path traversal sequences are not allowed.';
  }
  if (trimmed === 'storage' || trimmed.startsWith('storage/') || trimmed === '.git' || trimmed.startsWith('.git/')) {
    return 'Access to internal storage or git directories is not allowed.';
  }
  return '';
}

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');

  const [files, setFiles] = useState([]);
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFilename, setActiveFilename] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [editorCursor, setEditorCursor] = useState({ line: 1, column: 1 });

  const [versions, setVersions] = useState([]);
  const [filteredVersions, setFilteredVersions] = useState([]);
  const [historySearchType, setHistorySearchType] = useState('filename');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historySortBy, setHistorySortBy] = useState('id-desc');
  const [historyLoading, setHistoryLoading] = useState(false);

  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [activities, setActivities] = useState([]);

  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [diffBaseId, setDiffBaseId] = useState(null);
  const [diffTargetId, setDiffTargetId] = useState(null);
  const [backendDiff, setBackendDiff] = useState(null);
  const [diffError, setDiffError] = useState('');
  const [diffLoading, setDiffLoading] = useState(false);

  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [newFilename, setNewFilename] = useState('');
  const [newFileError, setNewFileError] = useState('');
  const [overwriteFileTarget, setOverwriteFileTarget] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteVersionTarget, setDeleteVersionTarget] = useState(null);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [unsavedCloseTarget, setUnsavedCloseTarget] = useState(null);

  const [commitModalOpen, setCommitModalOpen] = useState(false);
  const [commitFilename, setCommitFilename] = useState('');
  const [commitError, setCommitError] = useState('');
  const [editorNotice, setEditorNotice] = useState('');
  const [historyNotice, setHistoryNotice] = useState(null);

  const [storageModalAction, setStorageModalAction] = useState(null);
  const [adminTokenInput, setAdminTokenInput] = useState('');
  const [storageError, setStorageError] = useState('');
  const [storageBusy, setStorageBusy] = useState(false);

  const [statusMessage, setStatusMessage] = useState('Connecting to MiniGit C++ server...');

  const applyServerState = useCallback((state) => {
    const nextFiles = state.files ?? [];
    const nextVersions = state.versions ?? [];
    const nextUndo = state.undoStack ?? [];
    const nextRedo = state.redoStack ?? [];

    setFiles(nextFiles);
    setVersions(nextVersions);
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);

    setDrafts((prev) => {
      const merged = {};
      for (const f of nextFiles) {
        merged[f.name] = f.content;
      }
      // Preserve unsaved local edits if file still exists
      for (const [name, val] of Object.entries(prev)) {
        const disk = nextFiles.find((f) => f.name === name);
        if (disk && val !== disk.content) {
          merged[name] = val;
        }
      }
      return merged;
    });

    setOpenTabs((prev) => {
      const valid = prev.filter((name) => nextFiles.some((f) => f.name === name));
      if (valid.length === 0 && nextFiles.length > 0) {
        return [nextFiles[0].name];
      }
      return valid;
    });

    setActiveFilename((prev) => {
      if (prev && nextFiles.some((f) => f.name === prev)) return prev;
      return nextFiles[0]?.name ?? null;
    });

    if (nextVersions.length >= 2) {
      setDiffBaseId((prev) =>
        prev && nextVersions.some((v) => v.versionId === prev)
          ? prev
          : nextVersions[nextVersions.length - 2].versionId
      );
      setDiffTargetId((prev) =>
        prev && nextVersions.some((v) => v.versionId === prev)
          ? prev
          : nextVersions[nextVersions.length - 1].versionId
      );
    } else {
      setDiffBaseId(nextVersions[0]?.versionId ?? null);
      setDiffTargetId(nextVersions[0]?.versionId ?? null);
    }
  }, []);

  const pushActivity = (type, title, detail) => {
    setActivities((prev) => [
      { id: `act-${Date.now()}-${Math.random()}`, type, title, detail, timestamp: formatNow() },
      ...prev,
    ]);
  };

  // Initial hydration from C++ backend
  useEffect(() => {
    let active = true;
    minigitApi
      .getState()
      .then((state) => {
        if (!active) return;
        applyServerState(state);
        setStatusMessage('Connected to MiniGit C++ backend');
      })
      .catch((err) => {
        if (!active) return;
        setStatusMessage(`Backend unavailable: ${err.message}`);
      });
    return () => {
      active = false;
    };
  }, [applyServerState]);

  // Query C++ Search & Bubble Sort whenever HistoryView filters or versions update
  const refreshFilteredVersions = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await minigitApi.getVersions({
        searchType: historyQuery.trim() ? historySearchType : '',
        query: historyQuery.trim(),
        sortBy: historySortBy,
      });
      setFilteredVersions(data.versions ?? []);
    } catch (err) {
      setFilteredVersions([]);
      setStatusMessage(`History query error: ${err.message}`);
    } finally {
      setHistoryLoading(false);
    }
  }, [historySearchType, historyQuery, historySortBy]);

  useEffect(() => {
    refreshFilteredVersions();
  }, [refreshFilteredVersions, versions]);

  // Fetch live C++ LCS comparison whenever DiffView is active and pair changes
  useEffect(() => {
    if (activeView !== 'diff' || versions.length < 2 || !diffBaseId || !diffTargetId) {
      return;
    }
    let cancelled = false;
    setDiffLoading(true);
    setDiffError('');
    minigitApi
      .compareVersions(diffBaseId, diffTargetId)
      .then((res) => {
        if (!cancelled) setBackendDiff(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setBackendDiff(null);
          setDiffError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setDiffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeView, diffBaseId, diffTargetId, versions]);

  const activeFile = files.find((f) => f.name === activeFilename) ?? null;
  const activeDraft = activeFile ? (drafts[activeFile.name] ?? activeFile.content) : '';

  const dirtyFiles = new Set(
    files
      .filter((f) => (drafts[f.name] ?? f.content) !== f.content)
      .map((f) => f.name)
  );

  const handleSelectFile = (filename) => {
    setOpenTabs((prev) => (prev.includes(filename) ? prev : [...prev, filename]));
    setActiveFilename(filename);
    setEditorNotice('');
    setStatusMessage(`Opened '${filename}'`);
  };

  const closeTabImmediately = (tabName) => {
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t !== tabName);
      if (activeFilename === tabName) {
        const closedIdx = prev.indexOf(tabName);
        const fallback = next[closedIdx] ?? next[closedIdx - 1] ?? null;
        setActiveFilename(fallback);
      }
      return next;
    });
  };

  const handleRequestCloseTab = (tabName) => {
    if (dirtyFiles.has(tabName)) {
      setUnsavedCloseTarget(tabName);
      return;
    }
    closeTabImmediately(tabName);
  };

  const handleChangeDraft = (val) => {
    if (!activeFilename) return;
    if (editorNotice) setEditorNotice('');
    setDrafts((prev) => ({ ...prev, [activeFilename]: val }));
  };

  const handleSaveEdit = async (filename, content, appendMode) => {
    setEditorNotice('');
    try {
      const res = await minigitApi.editFile(filename, content, {
        appendMode,
        overwrite: true,
      });
      const updatedFiles = res.files ?? [];
      setFiles(updatedFiles);
      setUndoStack(res.undoStack ?? []);
      setRedoStack(res.redoStack ?? []);
      setDrafts((prev) => ({ ...prev, [filename]: res.file?.content ?? content }));
      pushActivity(
        'edit',
        `${appendMode ? 'Appended' : 'Saved'} ${filename}`,
        'Prior state recorded on C++ Undo Stack'
      );
      setStatusMessage(`Saved '${filename}'`);
    } catch (err) {
      setStatusMessage(`Save failed: ${err.message}`);
    }
  };

  const handleCommitVersion = async (filename) => {
    setEditorNotice('');
    try {
      const file = files.find((f) => f.name === filename);
      if (file && (drafts[filename] ?? file.content) !== file.content) {
        const editRes = await minigitApi.editFile(filename, drafts[filename], {
          appendMode: false,
          overwrite: true,
        });
        setFiles(editRes.files ?? []);
        setUndoStack(editRes.undoStack ?? []);
        setRedoStack(editRes.redoStack ?? []);
        setDrafts((prev) => ({ ...prev, [filename]: editRes.file?.content ?? drafts[filename] }));
      }

      const res = await minigitApi.commitVersion(filename);
      const state = await minigitApi.getState();
      applyServerState(state);
      const committed = res.version;
      pushActivity(
        'commit',
        `Committed Version ${committed.versionId}`,
        `${committed.filename} snapshot saved to VersionHistory`
      );
      setStatusMessage(`Committed Version ${committed.versionId} of '${committed.filename}'`);
      return { ok: true };
    } catch (err) {
      const msg = err.message === 'No changes to commit.' ? 'No changes to commit.' : `Commit failed: ${err.message}`;
      setStatusMessage(msg);
      if (err.message === 'No changes to commit.') {
        setEditorNotice('No changes to commit.');
      }
      return { ok: false, error: err.message };
    }
  };

  const handleUndo = async () => {
    try {
      const state = await minigitApi.undo();
      setDrafts(Object.fromEntries((state.files ?? []).map((f) => [f.name, f.content])));
      applyServerState(state);
      pushActivity('undo', 'Executed Undo', 'Restored previous state from C++ Undo Stack');
      setStatusMessage('UNDO executed via C++ UndoRedoManager');
    } catch (err) {
      setStatusMessage(`Undo failed: ${err.message}`);
    }
  };

  const handleRedo = async () => {
    try {
      const state = await minigitApi.redo();
      setDrafts(Object.fromEntries((state.files ?? []).map((f) => [f.name, f.content])));
      applyServerState(state);
      pushActivity('redo', 'Executed Redo', 'Re-applied state from C++ Redo Stack');
      setStatusMessage('REDO executed via C++ UndoRedoManager');
    } catch (err) {
      setStatusMessage(`Redo failed: ${err.message}`);
    }
  };

  const handleConfirmRestoreVersion = async () => {
    if (!restoreTarget) return;
    const version = restoreTarget;
    try {
      const res = await minigitApi.restoreVersion(version.versionId, version.filename);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const f of res.files ?? []) next[f.name] = f.content;
        return next;
      });
      applyServerState({
        files: res.files,
        versions: res.versions,
        undoStack: res.undoStack,
        redoStack: res.redoStack,
      });
      const latest = res.versions?.[res.versions.length - 1];
      pushActivity(
        'restore',
        `Restored Version ${version.versionId}${latest ? ` → v${latest.versionId}` : ''}`,
        `${version.filename} restored while preserving history`
      );
      handleSelectFile(version.filename);
      setRestoreTarget(null);
      setActiveView('editor');
      setStatusMessage(`Restored Version ${version.versionId} of '${version.filename}'`);
    } catch (err) {
      setStatusMessage(`Restore failed: ${err.message}`);
      setRestoreTarget(null);
    }
  };

  const openNewFileDialog = (prefix = '') => {
    setNewFilename(typeof prefix === 'string' ? prefix : '');
    setNewFileError('');
    setNewFileModalOpen(true);
  };

  const finalizeCreateFile = async (trimmed, overwrite) => {
    const res = await minigitApi.createFile(trimmed, { overwrite });
    setFiles(res.files ?? []);
    setDrafts((prev) => ({ ...prev, [trimmed]: res.file?.content ?? '' }));
    pushActivity('create', `Created ${trimmed}`, 'New workspace file created on disk');
    handleSelectFile(trimmed);
    setActiveView('editor');
    setNewFilename('');
    setNewFileError('');
    setNewFileModalOpen(false);
    setOverwriteFileTarget(null);
    setStatusMessage(`Created '${trimmed}'`);
  };

  const handleCreateFile = async (e) => {
    e.preventDefault();
    const error = validateFilePath(newFilename);
    if (error) {
      setNewFileError(error);
      return;
    }

    const trimmed = newFilename.trim().replace(/^\/+/, '');
    try {
      await finalizeCreateFile(trimmed, false);
    } catch (err) {
      if (err.status === 409) {
        setNewFileModalOpen(false);
        setOverwriteFileTarget(trimmed);
      } else {
        setNewFileError(err.message);
      }
    }
  };

  const handleConfirmDeleteFile = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    try {
      const res = await minigitApi.deleteFile(target);
      setFiles(res.files ?? []);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[target];
        return next;
      });
      closeTabImmediately(target);
      setDeleteTarget(null);
      setStatusMessage(`Deleted '${target}' from workspace`);
    } catch (err) {
      setStatusMessage(`Delete failed: ${err.message}`);
      setDeleteTarget(null);
    }
  };

  const handleConfirmDeleteVersion = async () => {
    if (!deleteVersionTarget) return;
    const target = deleteVersionTarget;
    try {
      const res = await minigitApi.deleteVersion(target.versionId);
      const nextVersions = res.versions ?? [];
      setVersions(nextVersions);
      setFilteredVersions((prev) => prev.filter((v) => v.versionId !== target.versionId));
      if (selectedHistoryId === target.versionId) {
        setSelectedHistoryId(nextVersions[nextVersions.length - 1]?.versionId ?? null);
      }
      if (diffBaseId === target.versionId) {
        setDiffBaseId(nextVersions[0]?.versionId ?? null);
      }
      if (diffTargetId === target.versionId) {
        setDiffTargetId(nextVersions[nextVersions.length - 1]?.versionId ?? null);
      }
      pushActivity(
        'edit',
        `Deleted Version ${target.versionId}`,
        `Removed v${target.versionId} (${target.filename}) from VersionHistory`
      );
      setDeleteVersionTarget(null);
      setHistoryNotice({ type: 'success', text: `Deleted v${target.versionId}` });
      setStatusMessage(`Deleted Version ${target.versionId} of '${target.filename}'`);
    } catch (err) {
      setDeleteVersionTarget(null);
      setHistoryNotice({ type: 'error', text: err.message });
      setStatusMessage(`Delete version failed: ${err.message}`);
    }
  };

  const openCommitDialog = () => {
    const defaultTarget =
      activeFilename && files.some((f) => f.name === activeFilename)
        ? activeFilename
        : files[0]?.name ?? '';
    setCommitFilename(defaultTarget);
    setCommitError('');
    setCommitModalOpen(true);
  };

  const handleConfirmCommit = async (e) => {
    e.preventDefault();
    if (!commitFilename) return;
    setCommitError('');
    const result = await handleCommitVersion(commitFilename);
    if (result?.ok) {
      setCommitModalOpen(false);
    } else {
      setCommitError(result?.error || 'Failed to commit version.');
    }
  };

  const handleSubmitStorageAction = async (e) => {
    e.preventDefault();
    if (!storageModalAction) return;
    setStorageBusy(true);
    setStorageError('');
    try {
      if (storageModalAction === 'save') {
        const res = await minigitApi.saveStorage(adminTokenInput);
        setStatusMessage(`Saved ${res.versions} version(s) to persistent C++ storage`);
      } else {
        const state = await minigitApi.loadStorage(adminTokenInput);
        setDrafts(Object.fromEntries((state.files ?? []).map((f) => [f.name, f.content])));
        applyServerState(state);
        setStatusMessage(`Loaded ${state.versions?.length ?? 0} version(s) from C++ storage`);
      }
      setStorageModalAction(null);
    } catch (err) {
      setStorageError(err.message);
    } finally {
      setStorageBusy(false);
    }
  };

  const selectedCommitContent =
    drafts[commitFilename] ??
    files.find((f) => f.name === commitFilename)?.content ??
    '';

  return (
    <>
      <AppShell
        activeView={activeView}
        onSelectView={setActiveView}
        files={files}
        activeFilename={activeFilename}
        dirtyFiles={dirtyFiles}
        onSelectFile={handleSelectFile}
        onOpenNewFileModal={openNewFileDialog}
        onRequestDeleteFile={(fname) => setDeleteTarget(fname)}
        onOpenCommitModal={openCommitDialog}
        undoCount={undoStack.length}
        redoCount={redoStack.length}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveProject={() => {
          setStorageError('');
          setStorageModalAction('save');
        }}
        onLoadProject={() => {
          setStorageError('');
          setStorageModalAction('load');
        }}
        versionCount={versions.length}
        statusMessage={statusMessage}
        editorCursor={editorCursor}
        activeLanguage={activeFile ? inferLanguage(activeFile.name) : 'plaintext'}
      >
        {activeView === 'dashboard' && (
          <DashboardView
            files={files}
            versions={versions}
            activities={activities}
            dirtyFiles={dirtyFiles}
            undoCount={undoStack.length}
            redoCount={redoStack.length}
            onOpenNewFileModal={() => openNewFileDialog('')}
            onSelectFile={handleSelectFile}
            onNavigate={setActiveView}
            onInspectVersion={(versionId) => {
              setSelectedHistoryId(versionId);
              setActiveView('history');
            }}
            onCompareLatest={() => {
              if (versions.length >= 2) {
                setDiffBaseId(versions[versions.length - 2].versionId);
                setDiffTargetId(versions[versions.length - 1].versionId);
              }
              setActiveView('diff');
            }}
            onRequestRestoreVersion={(ver) => setRestoreTarget(ver)}
          />
        )}

        {activeView === 'editor' && (
          <div className="h-full min-h-[520px]">
            <EditorView
              openTabs={openTabs}
              activeFile={activeFile}
              draftContent={activeDraft}
              dirtyFiles={dirtyFiles}
              commitNotice={editorNotice}
              onSelectTab={handleSelectFile}
              onRequestCloseTab={handleRequestCloseTab}
              onChangeDraft={handleChangeDraft}
              onSaveEdit={handleSaveEdit}
              onCommitVersion={handleCommitVersion}
              onOpenNewFileModal={() => openNewFileDialog('')}
              onCursorChange={setEditorCursor}
            />
          </div>
        )}

        {activeView === 'history' && (
          <div className="h-full min-h-[520px]">
            <HistoryView
              versions={filteredVersions}
              allVersions={versions}
              allVersionsCount={versions.length}
              searchType={historySearchType}
              query={historyQuery}
              sortBy={historySortBy}
              onChangeSearchType={setHistorySearchType}
              onChangeQuery={setHistoryQuery}
              onChangeSortBy={setHistorySortBy}
              onClearSearch={() => setHistoryQuery('')}
              historyNotice={historyNotice}
              isLoading={historyLoading}
              initialSelectedId={selectedHistoryId}
              onRequestRestoreVersion={(ver) => setRestoreTarget(ver)}
              onRequestDeleteVersion={(ver) => setDeleteVersionTarget(ver)}
              onCompareVersion={(id) => {
                const clicked = versions.find((v) => v.versionId === id);
                const sameFilePrev = clicked
                  ? [...versions]
                      .reverse()
                      .find((v) => v.filename === clicked.filename && v.versionId < id)
                  : null;
                if (sameFilePrev) {
                  setDiffBaseId(sameFilePrev.versionId);
                }
                setDiffTargetId(id);
                setActiveView('diff');
              }}
            />
          </div>
        )}

        {activeView === 'diff' && (
          <div className="h-full min-h-[520px]">
            <DiffView
              versions={versions}
              baseId={diffBaseId}
              targetId={diffTargetId}
              onChangeBase={setDiffBaseId}
              onChangeTarget={setDiffTargetId}
              backendDiff={backendDiff}
              diffError={diffError}
              isLoading={diffLoading}
            />
          </div>
        )}

        {activeView === 'stacks' && (
          <div className="h-full min-h-[520px]">
            <StacksView
              undoStack={undoStack}
              redoStack={redoStack}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />
          </div>
        )}
      </AppShell>

      {/* Create New File Modal */}
      <Modal
        open={newFileModalOpen}
        onClose={() => setNewFileModalOpen(false)}
        title="Create New File"
        subtitle="Include a folder prefix (e.g. src/helper.h) to organize workspace files."
        footer={
          <>
            <Button variant="ghost" onClick={() => setNewFileModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="new-file-form">
              Create File
            </Button>
          </>
        }
      >
        <form id="new-file-form" onSubmit={handleCreateFile} className="space-y-2.5">
          <label className="block text-xs font-medium text-ink-secondary">File Path</label>
          <Input
            autoFocus
            value={newFilename}
            error={Boolean(newFileError)}
            onChange={(e) => {
              setNewFilename(e.target.value);
              if (newFileError) setNewFileError('');
            }}
            placeholder="e.g. src/main.cpp or notes.txt"
          />
          {newFileError && <p className="text-xs text-diff-del">{newFileError}</p>}
        </form>
      </Modal>

      {/* Overwrite Existing File Confirmation Modal */}
      <Modal
        open={Boolean(overwriteFileTarget)}
        onClose={() => setOverwriteFileTarget(null)}
        title="File Already Exists"
        subtitle="Confirm overwriting an existing workspace file."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOverwriteFileTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await finalizeCreateFile(overwriteFileTarget, true);
                } catch (err) {
                  setStatusMessage(`Overwrite failed: ${err.message}`);
                  setOverwriteFileTarget(null);
                }
              }}
            >
              Overwrite with Empty File
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-ink-secondary leading-relaxed">
          <span className="font-mono text-ink-primary">{overwriteFileTarget}</span> already
          exists in the workspace. Do you want to overwrite it with an empty file?
        </p>
      </Modal>

      {/* Delete File Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete File"
        subtitle="Remove this file from the workspace explorer and close its tab."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" icon={Trash2} onClick={handleConfirmDeleteFile}>
              Delete File
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-ink-secondary leading-relaxed">
          Are you sure you want to delete{' '}
          <span className="font-mono text-ink-primary">{deleteTarget}</span>? Existing
          committed snapshots in Version History remain preserved.
        </p>
      </Modal>

      {/* Delete Version Confirmation Modal */}
      <Modal
        open={Boolean(deleteVersionTarget)}
        onClose={() => setDeleteVersionTarget(null)}
        title="Delete Version"
        subtitle="Permanently remove this snapshot from the VersionHistory linked list."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteVersionTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" icon={Trash2} onClick={handleConfirmDeleteVersion}>
              Delete Version
            </Button>
          </>
        }
      >
        {deleteVersionTarget && (
          <div className="space-y-2 text-[13px] text-ink-secondary leading-relaxed">
            <p>
              Delete <span className="font-mono text-lavender">v{deleteVersionTarget.versionId}</span>{' '}
              (<span className="font-mono text-ink-primary">{deleteVersionTarget.filename}</span>)?
            </p>
            <p className="text-xs text-ink-muted">
              This removes the committed snapshot node and backup file from storage. Your current
              workspace file will not be modified.
            </p>
          </div>
        )}
      </Modal>

      {/* Restore Version Confirmation Modal */}
      <Modal
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title="Restore Previous Version"
        subtitle="Overwrite working file while preserving immutable commit history."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRestoreTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" icon={RotateCcw} onClick={handleConfirmRestoreVersion}>
              Confirm Restore
            </Button>
          </>
        }
      >
        {restoreTarget && (
          <div className="space-y-2.5 text-[13px] text-ink-secondary leading-relaxed">
            <p>
              Restore <span className="font-mono text-ink-primary">{restoreTarget.filename}</span>{' '}
              to <span className="font-mono text-lavender">v{restoreTarget.versionId}</span>?
            </p>
            <p className="text-xs text-ink-muted">
              The current file content will be pushed onto the C++ Undo Stack, and a new version
              record will be appended to history.
            </p>
          </div>
        )}
      </Modal>

      {/* Unsaved Tab Close Confirmation Modal */}
      <Modal
        open={Boolean(unsavedCloseTarget)}
        onClose={() => setUnsavedCloseTarget(null)}
        title="Unsaved Changes"
        subtitle="This tab contains edits that have not been saved."
        footer={
          <>
            <Button variant="ghost" onClick={() => setUnsavedCloseTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                const target = unsavedCloseTarget;
                const saved = files.find((f) => f.name === target)?.content ?? '';
                setDrafts((prev) => ({ ...prev, [target]: saved }));
                closeTabImmediately(target);
                setUnsavedCloseTarget(null);
              }}
            >
              Discard
            </Button>
            <Button
              variant="primary"
              icon={Save}
              onClick={async () => {
                const target = unsavedCloseTarget;
                await handleSaveEdit(target, drafts[target] ?? '', false);
                closeTabImmediately(target);
                setUnsavedCloseTarget(null);
              }}
            >
              Save & Close
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-ink-secondary leading-relaxed">
          Do you want to save your changes to{' '}
          <span className="font-mono text-ink-primary">{unsavedCloseTarget}</span> before
          closing?
        </p>
      </Modal>

      {/* Create Commit Modal */}
      <Modal
        open={commitModalOpen}
        onClose={() => setCommitModalOpen(false)}
        title="Create Commit"
        subtitle="Save a new immutable snapshot to the C++ VersionHistory linked list."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCommitModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="commit-version-form"
              icon={GitCommitHorizontal}
              disabled={!commitFilename}
            >
              Commit Version
            </Button>
          </>
        }
      >
        <form id="commit-version-form" onSubmit={handleConfirmCommit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-secondary">Target File</label>
            <Select
              className="w-full"
              value={commitFilename}
              onChange={(e) => {
                setCommitFilename(e.target.value);
                if (commitError) setCommitError('');
              }}
              options={files.map((f) => ({
                value: f.name,
                label: `${f.name}${dirtyFiles.has(f.name) ? ' (modified)' : ''}`,
              }))}
            />
          </div>

          {commitError && <p className="text-xs text-warn font-medium">{commitError}</p>}

          {commitFilename && (
            <div className="rounded-lg border border-border-subtle bg-canvas/60 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-ink-secondary">{commitFilename}</span>
                <Badge variant={dirtyFiles.has(commitFilename) ? 'warning' : 'neutral'} mono>
                  {selectedCommitContent.split('\n').length} line(s)
                </Badge>
              </div>
              <pre className="max-h-36 overflow-auto font-mono text-[11px] leading-5 text-ink-muted">
                {selectedCommitContent || '(empty file)'}
              </pre>
            </div>
          )}
        </form>
      </Modal>

      {/* Storage Admin Authorization Modal */}
      <Modal
        open={Boolean(storageModalAction)}
        onClose={() => setStorageModalAction(null)}
        title={storageModalAction === 'save' ? 'Save Project Storage' : 'Load Project Storage'}
        subtitle="Storage management endpoints require server authorization (MINIGIT_ADMIN_TOKEN)."
        footer={
          <>
            <Button variant="ghost" onClick={() => setStorageModalAction(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="storage-auth-form"
              loading={storageBusy}
              icon={KeyRound}
            >
              {storageModalAction === 'save' ? 'Save Data' : 'Load Data'}
            </Button>
          </>
        }
      >
        <form id="storage-auth-form" onSubmit={handleSubmitStorageAction} className="space-y-2.5">
          <label className="block text-xs font-medium text-ink-secondary">
            Admin Token
          </label>
          <Input
            type="password"
            autoFocus
            value={adminTokenInput}
            error={Boolean(storageError)}
            onChange={(e) => {
              setAdminTokenInput(e.target.value);
              if (storageError) setStorageError('');
            }}
            placeholder="Enter MINIGIT_ADMIN_TOKEN"
          />
          {storageError && <p className="text-xs text-diff-del">{storageError}</p>}
        </form>
      </Modal>
    </>
  );
}
