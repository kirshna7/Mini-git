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


class DiffResult {
private:
    bool valid;
    std::string errorMessage;
    bool identical;
    std::string label1;
    std::string label2;
    int linesV1;
    int linesV2;
    int unchangedCount;
    int addedCount;
    int removedCount;
    std::vector<DiffLine> lines;

public:
    DiffResult();
    DiffResult(bool isValid, const std::string& err, bool isIdentical,
               const std::string& lbl1, const std::string& lbl2,
               int countV1, int countV2, int unchanged, int added, int removed,
               const std::vector<DiffLine>& diffLines);

    bool isValid() const;
    std::string getErrorMessage() const;
    bool isIdentical() const;
    std::string getLabel1() const;
    std::string getLabel2() const;
    int getLinesV1() const;
    int getLinesV2() const;
    int getUnchangedCount() const;
    int getAddedCount() const;
    int getRemovedCount() const;
    const std::vector<DiffLine>& getLines() const;
};


class Compare {
private:
    
    std::vector<std::string> splitLines(const std::string& text) const;

public:
    Compare();
    ~Compare();

    DiffResult computeContentsDiff(const std::string& label1, const std::string& content1,
                                   const std::string& label2, const std::string& content2) const;

    DiffResult computeVersionsDiff(const Version* v1, const Version* v2) const;

    DiffResult computeFileVersionsDiff(const VersionHistory& history, int versionId1, int versionId2) const;
   
    bool compareVersions(const Version* v1, const Version* v2) const;

   
    bool compareFileVersions(const VersionHistory& history, int versionId1, int versionId2) const;

   
    bool compareContents(const std::string& label1, const std::string& content1,
                         const std::string& label2, const std::string& content2) const;

    
    bool compareFiles(const std::string& filePath1, const std::string& filePath2) const;
};

#endif 
