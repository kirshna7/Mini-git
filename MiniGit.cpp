#include "MiniGit.h"
#include <iostream>
#include <fstream>
#include <sstream>
#include <vector>


static std::string sanitizeForSnapshot(const std::string& path) {
    std::string safe = path;
    for (char& ch : safe) {
        if (ch == '/' || ch == '\\') {
            ch = '_';
        }
    }
    return safe;
}

MiniGit::MiniGit()
    : storageDir("storage"),
      versionsDir("storage/versions"),
      historyFile("storage/version_history.txt"),
      undoRedoFile("storage/undo_redo_state.txt"),
      metadataFile("storage/metadata.txt") {
    fileManager.createDirectory(storageDir);
    fileManager.createDirectory(versionsDir);
    autoLoadStartup();
}

MiniGit::MiniGit(const std::string& workspaceRoot, const std::string& storageRoot)
    : storageDir(storageRoot),
      versionsDir(storageRoot + "/versions"),
      historyFile(storageRoot + "/version_history.txt"),
      undoRedoFile(storageRoot + "/undo_redo_state.txt"),
      metadataFile(storageRoot + "/metadata.txt") {
    if (!workspaceRoot.empty()) {
        fileManager.setWorkspaceRoot(workspaceRoot);
        fileManager.createDirectory(workspaceRoot);
    }
    fileManager.createDirectory(storageDir);
    fileManager.createDirectory(versionsDir);
    autoLoadStartup();
}

MiniGit::~MiniGit() {}


void MiniGit::autoLoadStartup() {
    if (fileManager.fileExists(historyFile)) {
        std::cout << "[Storage] Found existing repository data in '" << storageDir << "/'. Auto-loading...\n";
        loadProjectData();
    } else {
        std::cout << "[Storage] Initialized new repository storage in '" << storageDir << "/'.\n";
    }
}


bool MiniGit::createNewFile(const std::string& filename, bool forceOverwrite) {
    if (fileManager.getWorkspaceRoot().empty()) {
        return fileManager.createFile(filename, forceOverwrite);
    }
    std::string err;
    return fileManager.createWorkspaceFile(filename, forceOverwrite, err);
}

bool MiniGit::createNewFileWithError(const std::string& filename, bool forceOverwrite, std::string& outError) {
    return fileManager.createWorkspaceFile(filename, forceOverwrite, outError);
}


bool MiniGit::editExistingFile(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite) {
    if (fileManager.getWorkspaceRoot().empty()) {
        if (!fileManager.fileExists(filename)) {
            std::cerr << "[Error] Cannot edit: File '" << filename << "' does not exist.\n";
            return false;
        }

        std::string currentContent;
        fileManager.readFile(filename, currentContent);

        std::string desc = appendMode ? "Appended text" : "Replaced content";
        undoRedo.recordEdit(filename, currentContent, desc);

        return fileManager.editFile(filename, newContent, appendMode, forceOverwrite);
    }

    std::string err;
    return editExistingFileWithError(filename, newContent, appendMode, forceOverwrite, err);
}

bool MiniGit::editExistingFileWithError(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite, std::string& outError) {
    if (!fileManager.validateWorkspacePath(filename, outError)) {
        return false;
    }
    if (!fileManager.workspaceFileExists(filename)) {
        outError = "Cannot edit: File '" + filename + "' does not exist.";
        return false;
    }

    std::string currentContent;
    fileManager.readWorkspaceFile(filename, currentContent);

    if (!fileManager.editWorkspaceFile(filename, newContent, appendMode, forceOverwrite, outError)) {
        return false;
    }

    std::string desc = appendMode ? "Appended text" : "Replaced content";
    undoRedo.recordEdit(filename, currentContent, desc);
    return true;
}

bool MiniGit::deleteWorkspaceFile(const std::string& filename, std::string& outError) {
    return fileManager.deleteWorkspaceFile(filename, outError);
}

std::vector<std::string> MiniGit::listWorkspaceFiles() const {
    return fileManager.listWorkspaceFiles();
}


void MiniGit::viewFileContent(const std::string& filename) const {
    fileManager.readAndDisplayFile(filename);
}


bool MiniGit::saveNewVersion(const std::string& filename) {
    std::string err;
    return saveNewVersionResult(filename, err) != nullptr;
}

Version* MiniGit::saveNewVersionResult(const std::string& filename, std::string& outError) {
    if (fileManager.getWorkspaceRoot().empty()) {
        if (!fileManager.fileExists(filename)) {
            outError = "Cannot commit version: File '" + filename + "' does not exist.";
            std::cerr << "[Error] " << outError << "\n";
            return nullptr;
        }
        std::string content;
        if (!fileManager.readFile(filename, content)) {
            outError = "Failed to read content from '" + filename + "'.";
            std::cerr << "[Error] " << outError << "\n";
            return nullptr;
        }
        Version* latestForFile = history.getLatestVersionOfFile(filename);
        if (latestForFile != nullptr && latestForFile->getContent() == content) {
            outError = "No changes to commit.";
            std::cout << "[Notice] No changes to commit for '" << filename << "'.\n";
            return nullptr;
        }
        Version* v = history.addVersion(filename, content);
        if (v != nullptr) {
            std::string snapshotPath = versionsDir + "/v" + std::to_string(v->getVersionId()) + "_" + sanitizeForSnapshot(filename) + ".txt";
            fileManager.saveFile(snapshotPath, content);
            std::cout << "[Success] Committed Version " << v->getVersionId()
                      << " of '" << filename << "' to Version History.\n";
            std::cout << "[Storage] Snapshot stored in '" << snapshotPath << "'.\n";
            return v;
        }
        outError = "Failed to add version to history.";
        return nullptr;
    }

    if (!fileManager.validateWorkspacePath(filename, outError)) {
        return nullptr;
    }
    if (!fileManager.workspaceFileExists(filename)) {
        outError = "Cannot commit version: File '" + filename + "' does not exist.";
        return nullptr;
    }

    std::string content;
    if (!fileManager.readWorkspaceFile(filename, content)) {
        outError = "Failed to read content from '" + filename + "'.";
        return nullptr;
    }

    Version* latestForFile = history.getLatestVersionOfFile(filename);
    if (latestForFile != nullptr && latestForFile->getContent() == content) {
        outError = "No changes to commit.";
        return nullptr;
    }

    Version* v = history.addVersion(filename, content);
    if (v != nullptr) {
        std::string snapshotPath = versionsDir + "/v" + std::to_string(v->getVersionId()) + "_" + sanitizeForSnapshot(filename) + ".txt";
        fileManager.saveFile(snapshotPath, content);
        return v;
    }
    outError = "Failed to add version to history.";
    return nullptr;
}


void MiniGit::viewVersionHistory(const std::string& filename) const {
    if (filename.empty()) {
        history.displayAllVersions();
    } else {
        history.displayVersionsOfFile(filename);
    }
}


void MiniGit::searchById(int id) const {
    Version* v = searchEngine.searchById(history, id);
    if (v != nullptr) {
        std::cout << "[Match Found] Version details:\n";
        v->printDetails();
    } else {
        std::cout << "[Notice] No version found with ID " << id << ".\n";
    }
}

void MiniGit::searchByFilename(const std::string& filename) const {
    std::vector<Version*> matches = searchEngine.searchByFilename(history, filename);
    if (matches.empty()) {
        std::cout << "[Notice] No versions found for file '" << filename << "'.\n";
        return;
    }

    std::cout << "\nFound " << matches.size() << " version(s) matching '" << filename << "':\n";
    for (Version* v : matches) {
        v->printDetails();
    }
}

void MiniGit::searchByKeyword(const std::string& keyword) const {
    std::vector<Version*> matches = searchEngine.searchByKeyword(history, keyword);
    if (matches.empty()) {
        std::cout << "[Notice] No versions found containing keyword '" << keyword << "'.\n";
        return;
    }

    std::cout << "\nFound " << matches.size() << " version(s) containing keyword '" << keyword << "':\n";
    for (Version* v : matches) {
        v->printDetails();
    }
}


void MiniGit::compareTwoVersions(int id1, int id2) const {
    if (history.getTotalVersions() < 2) {
        std::cout << "[Notice] At least 2 versions are required to run comparison.\n";
        return;
    }
    comparator.compareFileVersions(history, id1, id2);
}


bool MiniGit::restorePreviousVersion(int id, const std::string& targetFilename) {
    std::string err;
    return restorePreviousVersionWithError(id, targetFilename, err);
}

bool MiniGit::restorePreviousVersionWithError(int id, const std::string& targetFilename, std::string& outError) {
    if (!fileManager.getWorkspaceRoot().empty() && !fileManager.validateWorkspacePath(targetFilename, outError)) {
        return false;
    }

    Version* v = history.searchVersionById(id);
    if (v == nullptr) {
        outError = "Cannot restore: Version " + std::to_string(id) + " does not exist.";
        std::cerr << "[Error] " << outError << "\n";
        return false;
    }

    if (fileManager.workspaceFileExists(targetFilename)) {
        std::string currentDisk;
        fileManager.readWorkspaceFile(targetFilename, currentDisk);
        undoRedo.recordEdit(targetFilename, currentDisk, "Before restore of Version " + std::to_string(id));
    }

    if (!history.restoreVersion(id, targetFilename, fileManager)) {
        outError = "Failed to restore version " + std::to_string(id) + " to '" + targetFilename + "'.";
        return false;
    }
    return true;
}

bool MiniGit::deleteVersion(int id, std::string& outError) {
    Version* v = history.searchVersionById(id);
    if (v == nullptr) {
        outError = "Version " + std::to_string(id) + " does not exist.";
        return false;
    }

    Version* latestForFile = history.getLatestVersionOfFile(v->getFilename());
    if (latestForFile != nullptr && latestForFile->getVersionId() == id) {
        outError = "Cannot delete the currently active/latest version of '" + v->getFilename() + "'.";
        return false;
    }

    std::string snapshotPath = versionsDir + "/v" + std::to_string(v->getVersionId()) + "_" + sanitizeForSnapshot(v->getFilename()) + ".txt";
    if (!fileManager.fileExists(snapshotPath)) {
        outError = "Snapshot file '" + snapshotPath + "' is missing from storage.";
        return false;
    }

    if (!fileManager.deleteFile(snapshotPath)) {
        outError = "Failed to delete snapshot file '" + snapshotPath + "'.";
        return false;
    }

    if (!history.deleteVersion(id)) {
        outError = "Failed to delete version " + std::to_string(id) + " from history.";
        return false;
    }

    return true;
}


bool MiniGit::undo() {
    return undoRedo.undo(fileManager);
}


bool MiniGit::redo() {
    return undoRedo.redo(fileManager);
}


void MiniGit::sortVersionsById(bool ascending) {
    searchEngine.sortById(history, ascending);
    std::cout << "[Success] Version History sorted by ID ("
              << (ascending ? "Ascending" : "Descending") << ").\n";
    history.displayAllVersions();
}

void MiniGit::sortVersionsByTimestamp(bool ascending) {
    searchEngine.sortByTimestamp(history, ascending);
    std::cout << "[Success] Version History sorted by Timestamp ("
              << (ascending ? "Oldest First" : "Newest First") << ").\n";
    history.displayAllVersions();
}


bool MiniGit::saveProjectData() {
    fileManager.createDirectory(storageDir);
    fileManager.createDirectory(versionsDir);

    std::string historyTmp = historyFile + ".tmp";
    std::ofstream historyOut(historyTmp, std::ios::out | std::ios::trunc);
    if (!historyOut.is_open()) {
        std::cerr << "[Error] Failed to open '" << historyTmp << "' for writing.\n";
        return false;
    }

    int versionCount = 0;
    Version* current = history.getHead();
    while (current != nullptr) {
        historyOut << "===VERSION_RECORD===\n";
        historyOut << "ID:" << current->getVersionId() << "\n";
        historyOut << "FILE:" << current->getFilename() << "\n";
        historyOut << "TIMESTAMP:" << current->getTimestamp() << "\n";

        std::string snapshotFile = versionsDir + "/v" + std::to_string(current->getVersionId())
                                 + "_" + sanitizeForSnapshot(current->getFilename()) + ".txt";
        fileManager.saveFile(snapshotFile, current->getContent());
        historyOut << "SNAPSHOT:" << snapshotFile << "\n";

        historyOut << "---CONTENT_START---\n";
        historyOut << current->getContent();
        if (!current->getContent().empty() && current->getContent().back() != '\n') {
            historyOut << "\n";
        }
        historyOut << "---CONTENT_END---\n";
        historyOut << "===END_RECORD===\n";

        versionCount++;
        current = current->getNext();
    }

    historyOut.flush();
    historyOut.close();

    std::remove(historyFile.c_str());
    std::rename(historyTmp.c_str(), historyFile.c_str());

    std::string metaTmp = metadataFile + ".tmp";
    std::ofstream metaOut(metaTmp, std::ios::out | std::ios::trunc);
    if (metaOut.is_open()) {
        metaOut << "TOTAL_VERSIONS:" << versionCount << "\n";
        metaOut.flush();
        metaOut.close();
        std::remove(metadataFile.c_str());
        std::rename(metaTmp.c_str(), metadataFile.c_str());
    }

    std::string urTmp = undoRedoFile + ".tmp";
    std::ofstream urOut(urTmp, std::ios::out | std::ios::trunc);
    if (urOut.is_open()) {
        urOut << "[UNDO_STACK]\n";
        StackNode* uNode = undoRedo.getUndoStack().getTop();
        while (uNode != nullptr) {
            urOut << "---ITEM---\n";
            urOut << "FILE:" << uNode->getFilename() << "\n";
            urOut << "DESC:" << uNode->getDescription() << "\n";
            urOut << "DATA_START\n";
            urOut << uNode->getContent();
            if (!uNode->getContent().empty() && uNode->getContent().back() != '\n') {
                urOut << "\n";
            }
            urOut << "DATA_END\n";
            uNode = uNode->getNext();
        }
        urOut << "[END_UNDO_STACK]\n";

        urOut << "[REDO_STACK]\n";
        StackNode* rNode = undoRedo.getRedoStack().getTop();
        while (rNode != nullptr) {
            urOut << "---ITEM---\n";
            urOut << "FILE:" << rNode->getFilename() << "\n";
            urOut << "DESC:" << rNode->getDescription() << "\n";
            urOut << "DATA_START\n";
            urOut << rNode->getContent();
            if (!rNode->getContent().empty() && rNode->getContent().back() != '\n') {
                urOut << "\n";
            }
            urOut << "DATA_END\n";
            rNode = rNode->getNext();
        }
        urOut << "[END_REDO_STACK]\n";

        urOut.flush();
        urOut.close();
        std::remove(undoRedoFile.c_str());
        std::rename(urTmp.c_str(), undoRedoFile.c_str());
    }

    std::cout << "[Success] Permanent storage saved successfully:\n";
    std::cout << "  - Version History: " << versionCount << " versions recorded in '" << historyFile << "'\n";
    std::cout << "  - Snapshots stored in '" << versionsDir << "/'\n";
    std::cout << "  - Undo/Redo states saved in '" << undoRedoFile << "'\n";
    return true;
}


bool MiniGit::loadProjectData() {
    if (!fileManager.fileExists(historyFile)) {
        std::cerr << "[Notice] No existing storage found at '" << historyFile << "'.\n";
        return false;
    }

    std::ifstream historyIn(historyFile, std::ios::in);
    if (!historyIn.is_open()) {
        std::cerr << "[Error] Failed to open '" << historyFile << "' for reading.\n";
        return false;
    }

    history.clear();
    undoRedo.clearAll();

    std::string line;
    int loadedVersions = 0;

    while (std::getline(historyIn, line)) {
        if (line == "===VERSION_RECORD===") {
            int id = -1;
            std::string filename, timestamp, content;

            try {
                if (std::getline(historyIn, line) && line.rfind("ID:", 0) == 0) {
                    id = std::stoi(line.substr(3));
                }
                if (std::getline(historyIn, line) && line.rfind("FILE:", 0) == 0) {
                    filename = line.substr(5);
                }
                if (std::getline(historyIn, line) && line.rfind("TIMESTAMP:", 0) == 0) {
                    timestamp = line.substr(10);
                }
                std::string snapshotPath;
                std::streampos pos = historyIn.tellg();
                if (std::getline(historyIn, line)) {
                    if (line.rfind("SNAPSHOT:", 0) == 0) {
                        snapshotPath = line.substr(9);
                    } else {
                        historyIn.seekg(pos);
                    }
                }
                if (std::getline(historyIn, line) && line == "---CONTENT_START---") {
                    while (std::getline(historyIn, line) && line != "---CONTENT_END---") {
                        content += line + "\n";
                    }
                }
                if (!snapshotPath.empty() && fileManager.fileExists(snapshotPath)) {
                    std::string exactContent;
                    if (fileManager.readFile(snapshotPath, exactContent)) {
                        content = exactContent;
                    }
                }

                if (id != -1 && !filename.empty()) {
                    history.addVersionExplicit(id, filename, content, timestamp);
                    loadedVersions++;
                } else {
                    std::cerr << "[Warning] Skipping malformed version record.\n";
                }
            } catch (const std::exception& e) {
                std::cerr << "[Warning] Corrupted data record encountered: " << e.what() << ". Skipping.\n";
            }
        }
    }
    historyIn.close();

    if (fileManager.fileExists(undoRedoFile)) {
        std::ifstream urIn(undoRedoFile, std::ios::in);
        if (urIn.is_open()) {
            std::string section;
            std::vector<std::pair<std::pair<std::string, std::string>, std::string>> undoItems;
            std::vector<std::pair<std::pair<std::string, std::string>, std::string>> redoItems;

            while (std::getline(urIn, line)) {
                if (line == "[UNDO_STACK]") section = "UNDO";
                else if (line == "[REDO_STACK]") section = "REDO";
                else if (line == "[END_UNDO_STACK]" || line == "[END_REDO_STACK]") section = "";

                if (line == "---ITEM---") {
                    std::string uFile, uDesc, uData;
                    if (std::getline(urIn, line) && line.rfind("FILE:", 0) == 0) uFile = line.substr(5);
                    if (std::getline(urIn, line) && line.rfind("DESC:", 0) == 0) uDesc = line.substr(5);
                    if (std::getline(urIn, line) && line == "DATA_START") {
                        while (std::getline(urIn, line) && line != "DATA_END") {
                            uData += line + "\n";
                        }
                    }
                    if (section == "UNDO") {
                        undoItems.push_back({{uFile, uData}, uDesc});
                    } else if (section == "REDO") {
                        redoItems.push_back({{uFile, uData}, uDesc});
                    }
                }
            }
            urIn.close();

            for (auto it = undoItems.rbegin(); it != undoItems.rend(); ++it) {
                undoRedo.pushUndoRaw(it->first.first, it->first.second, it->second);
            }
            for (auto it = redoItems.rbegin(); it != redoItems.rend(); ++it) {
                undoRedo.pushRedoRaw(it->first.first, it->first.second, it->second);
            }
        }
    }

    std::cout << "[Success] Loaded " << loadedVersions << " versions and restored repository state.\n";
    return true;
}

FileManager& MiniGit::getFileManager() {
    return fileManager;
}

VersionHistory& MiniGit::getHistory() {
    return history;
}

UndoRedoManager& MiniGit::getUndoRedo() {
    return undoRedo;
}

const Search& MiniGit::getSearchEngine() const {
    return searchEngine;
}

const Compare& MiniGit::getComparator() const {
    return comparator;
}
