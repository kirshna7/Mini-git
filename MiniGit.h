#ifndef MINIGIT_H
#define MINIGIT_H

#include <string>
#include <vector>
#include "FileManager.h"
#include "VersionHistory.h"
#include "UndoRedo.h"
#include "Compare.h"
#include "Search.h"


class MiniGit {
private:
    FileManager fileManager;
    VersionHistory history;
    UndoRedoManager undoRedo;
    Compare comparator;
    Search searchEngine;

    std::string storageDir;
    std::string versionsDir;
    std::string historyFile;
    std::string undoRedoFile;
    std::string metadataFile;

    void autoLoadStartup();

public:
    MiniGit();
    MiniGit(const std::string& workspaceRoot, const std::string& storageRoot);
    ~MiniGit();

    bool createNewFile(const std::string& filename, bool forceOverwrite = false);
    bool createNewFileWithError(const std::string& filename, bool forceOverwrite, std::string& outError);

    bool editExistingFile(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite = false);
    bool editExistingFileWithError(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite, std::string& outError);

    bool deleteWorkspaceFile(const std::string& filename, std::string& outError);
    std::vector<std::string> listWorkspaceFiles() const;

    void viewFileContent(const std::string& filename) const;

    bool saveNewVersion(const std::string& filename);
    Version* saveNewVersionResult(const std::string& filename, std::string& outError);

    void viewVersionHistory(const std::string& filename = "") const;

    void searchById(int id) const;
    void searchByFilename(const std::string& filename) const;
    void searchByKeyword(const std::string& keyword) const;

    void compareTwoVersions(int id1, int id2) const;

    bool restorePreviousVersion(int id, const std::string& targetFilename);
    bool restorePreviousVersionWithError(int id, const std::string& targetFilename, std::string& outError);
    bool deleteVersion(int id, std::string& outError);

    bool undo();
    bool redo();

    void sortVersionsById(bool ascending);
    void sortVersionsByTimestamp(bool ascending);

    bool saveProjectData();
    bool loadProjectData();

    FileManager& getFileManager();
    VersionHistory& getHistory();
    UndoRedoManager& getUndoRedo();
    const Search& getSearchEngine() const;
    const Compare& getComparator() const;
};

#endif 
