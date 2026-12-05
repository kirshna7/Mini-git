#ifndef VERSIONHISTORY_H
#define VERSIONHISTORY_H

#include "Version.h"
#include "FileManager.h"
#include <string>


class VersionHistory {
private:
    Version* head;          
    Version* tail;          
    int totalVersions;      
    int nextVersionId;      

    
    static std::string getCurrentTimestamp();

public:
    VersionHistory();
    ~VersionHistory();

   
    Version* addVersion(const std::string& filename, const std::string& content);

    
    Version* addVersionWithTimestamp(const std::string& filename, const std::string& content, const std::string& timestamp);

    
    Version* addVersionExplicit(int id, const std::string& filename, const std::string& content, const std::string& timestamp);

   
    void displayVersionsOfFile(const std::string& filename) const;

   
    void displayAllVersions() const;

  
    Version* searchVersionById(int versionId) const;
    Version* findVersionById(int versionId) const;

  
    Version* getLatestVersion() const;
    Version* getLatestVersionOfFile(const std::string& filename) const;
    void displayLatestVersion() const;

    
    bool deleteVersion(int versionId);

    bool restoreVersion(int versionId, const std::string& targetPath, FileManager& fileManager);

  
    int getTotalVersions() const;
    int countVersionsTraversal() const;

    
    Version* getHead() const;
    Version* getTail() const;

    bool isEmpty() const;
    void clear();
};

#endif 
