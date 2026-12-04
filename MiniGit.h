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

    const std::string storageDir = "storage";
    const std::string versionsDir = "storage/versions";
    const std::string historyFile = "storage/version_history.txt";
    const std::string undoRedoFile = "storage/undo_redo_state.txt";
    const std::string metadataFile = "storage/metadata.txt";

    
    void autoLoadStartup();

public:
    MiniGit();
    ~MiniGit();

    
    bool createNewFile(const std::string& filename);

 
    bool editExistingFile(const std::string& filename, const std::string& newContent, bool appendMode);

    
    void viewFileContent(const std::string& filename) const;

    
    bool saveNewVersion(const std::string& filename);

    
    void viewVersionHistory(const std::string& filename = "") const;

    
    void searchById(int id) const;
    void searchByFilename(const std::string& filename) const;
    void searchByKeyword(const std::string& keyword) const;

    
    void compareTwoVersions(int id1, int id2) const;

   
    bool restorePreviousVersion(int id, const std::string& targetFilename);

    
    void undo();

    
    void redo();


    void sortVersionsById(bool ascending);
    void sortVersionsByTimestamp(bool ascending);

    
    bool saveProjectData();

   
    bool loadProjectData();

   
    FileManager& getFileManager();
    VersionHistory& getHistory();
    UndoRedoManager& getUndoRedo();
};

#endif 
