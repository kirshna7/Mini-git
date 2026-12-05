#ifndef FILEMANAGER_H
#define FILEMANAGER_H

#include <string>
#include <vector>


class FileManager {
private:
    std::string workspaceRoot;

    bool isValidFilename(const std::string& filename) const;

    bool askConfirmation(const std::string& message) const;

public:
    FileManager();
    ~FileManager();

    void setWorkspaceRoot(const std::string& rootDir);
    std::string getWorkspaceRoot() const;

    bool validateWorkspacePath(const std::string& filename, std::string& outError) const;
    std::string resolveWorkspacePath(const std::string& filename) const;

    bool createFile(const std::string& filename, bool forceOverwrite = false);

    bool writeFile(const std::string& filename, const std::string& content, bool forceOverwrite = false);

    bool readAndDisplayFile(const std::string& filename) const;

    bool editFile(const std::string& filename, const std::string& newContent, bool appendMode = true, bool forceOverwrite = false);

    bool fileExists(const std::string& filename) const;

    bool saveFile(const std::string& filename, const std::string& content);

    bool readFile(const std::string& filename, std::string& outContent) const;

    bool deleteFile(const std::string& filename);

    bool copyFile(const std::string& source, const std::string& destination);

    bool createDirectory(const std::string& path);

    // Workspace-scoped helpers (equal to direct operations when workspaceRoot is empty)
    bool workspaceFileExists(const std::string& filename) const;
    bool createWorkspaceFile(const std::string& filename, bool forceOverwrite, std::string& outError);
    bool editWorkspaceFile(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite, std::string& outError);
    bool saveWorkspaceFile(const std::string& filename, const std::string& content);
    bool readWorkspaceFile(const std::string& filename, std::string& outContent) const;
    bool deleteWorkspaceFile(const std::string& filename, std::string& outError);
    std::vector<std::string> listWorkspaceFiles() const;
};

#endif 
