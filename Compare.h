#ifndef COMPARE_H
#define COMPARE_H

#include <string>
#include <vector>
#include "Version.h"
#include "VersionHistory.h"


class DiffLine {
private:
    char operation;           
    std::string text;
    int lineNumberV1;
    int lineNumberV2;

public:
    DiffLine(char op, const std::string& lineText, int lineV1 = -1, int lineV2 = -1);

    char getOperation() const;
    std::string getText() const;
    int getLineNumberV1() const;
    int getLineNumberV2() const;
};


class Compare {
private:
    
    std::vector<std::string> splitLines(const std::string& text) const;

public:
    Compare();
    ~Compare();

   
    bool compareVersions(const Version* v1, const Version* v2) const;

   
    bool compareFileVersions(const VersionHistory& history, int versionId1, int versionId2) const;

   
    bool compareContents(const std::string& label1, const std::string& content1,
                         const std::string& label2, const std::string& content2) const;

    
    bool compareFiles(const std::string& filePath1, const std::string& filePath2) const;
};

#endif 
