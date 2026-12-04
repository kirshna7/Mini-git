#ifndef FILEMANAGER_H
#define FILEMANAGER_H

#include <string>
#include <vector>


class FileManager {
private:
    
    bool isValidFilename(const std::string& filename) const;

    
    bool askConfirmation(const std::string& message) const;

public:
    FileManager();
    ~FileManager();

    
    bool createFile(const std::string& filename);

    
    bool writeFile(const std::string& filename, const std::string& content);

    
    bool readAndDisplayFile(const std::string& filename) const;

    
    bool editFile(const std::string& filename, const std::string& newContent, bool appendMode = true);

    
    bool fileExists(const std::string& filename) const;

    
    bool saveFile(const std::string& filename, const std::string& content);

    
    bool readFile(const std::string& filename, std::string& outContent) const;

    
    bool copyFile(const std::string& source, const std::string& destination);

    
    bool createDirectory(const std::string& path);
};

#endif 
