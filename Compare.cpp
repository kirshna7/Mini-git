#include "Compare.h"
#include "FileManager.h"
#include <iostream>
#include <sstream>
#include <algorithm>
#include <iomanip>



DiffLine::DiffLine(char op, const std::string& lineText, int lineV1, int lineV2)
    : operation(op), text(lineText), lineNumberV1(lineV1), lineNumberV2(lineV2) {}

char DiffLine::getOperation() const {
    return operation;
}

std::string DiffLine::getText() const {
    return text;
}

int DiffLine::getLineNumberV1() const {
    return lineNumberV1;
}

int DiffLine::getLineNumberV2() const {
    return lineNumberV2;
}


DiffResult::DiffResult()
    : valid(false), errorMessage(""), identical(false), label1(""), label2(""),
      linesV1(0), linesV2(0), unchangedCount(0), addedCount(0), removedCount(0) {}

DiffResult::DiffResult(bool isValid, const std::string& err, bool isIdentical,
                       const std::string& lbl1, const std::string& lbl2,
                       int countV1, int countV2, int unchanged, int added, int removed,
                       const std::vector<DiffLine>& diffLines)
    : valid(isValid), errorMessage(err), identical(isIdentical), label1(lbl1), label2(lbl2),
      linesV1(countV1), linesV2(countV2), unchangedCount(unchanged),
      addedCount(added), removedCount(removed), lines(diffLines) {}

bool DiffResult::isValid() const { return valid; }
std::string DiffResult::getErrorMessage() const { return errorMessage; }
bool DiffResult::isIdentical() const { return identical; }
std::string DiffResult::getLabel1() const { return label1; }
std::string DiffResult::getLabel2() const { return label2; }
int DiffResult::getLinesV1() const { return linesV1; }
int DiffResult::getLinesV2() const { return linesV2; }
int DiffResult::getUnchangedCount() const { return unchangedCount; }
int DiffResult::getAddedCount() const { return addedCount; }
int DiffResult::getRemovedCount() const { return removedCount; }
const std::vector<DiffLine>& DiffResult::getLines() const { return lines; }


Compare::Compare() {}

Compare::~Compare() {}

std::vector<std::string> Compare::splitLines(const std::string& text) const {
    std::vector<std::string> lines;
    std::stringstream ss(text);
    std::string line;
    while (std::getline(ss, line)) {

        if (!line.empty() && line.back() == '\r') {
            line.pop_back();
        }
        lines.push_back(line);
    }
    return lines;
}

// Core Comparison Engine using Longest Common Subsequence (LCS)
DiffResult Compare::computeContentsDiff(const std::string& label1, const std::string& content1,
                                        const std::string& label2, const std::string& content2) const {
    std::vector<std::string> lines1 = splitLines(content1);
    std::vector<std::string> lines2 = splitLines(content2);

    int n = static_cast<int>(lines1.size());
    int m = static_cast<int>(lines2.size());

    if (content1 == content2) {
        std::vector<DiffLine> sameLines;
        sameLines.reserve(n);
        for (int idx = 0; idx < n; ++idx) {
            sameLines.push_back(DiffLine(' ', lines1[idx], idx + 1, idx + 1));
        }
        return DiffResult(true, "", true, label1, label2, n, m, n, 0, 0, sameLines);
    }

    std::vector<std::vector<int>> dp(n + 1, std::vector<int>(m + 1, 0));
    for (int i = 1; i <= n; ++i) {
        for (int j = 1; j <= m; ++j) {
            if (lines1[i - 1] == lines2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = std::max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
    }

    std::vector<DiffLine> diff;
    int i = n, j = m;
    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && lines1[i - 1] == lines2[j - 1]) {
            diff.push_back(DiffLine(' ', lines1[i - 1], i, j));
            i--;
            j--;
        } else if (j > 0 && (i == 0 || dp[i][j - 1] >= dp[i - 1][j])) {
            diff.push_back(DiffLine('+', lines2[j - 1], -1, j));
            j--;
        } else if (i > 0 && (j == 0 || dp[i][j - 1] < dp[i - 1][j])) {
            diff.push_back(DiffLine('-', lines1[i - 1], i, -1));
            i--;
        }
    }
    std::reverse(diff.begin(), diff.end());

    int addedCount = 0;
    int removedCount = 0;
    int unchangedCount = 0;

    for (const auto& dl : diff) {
        if (dl.getOperation() == '+') addedCount++;
        else if (dl.getOperation() == '-') removedCount++;
        else unchangedCount++;
    }

    return DiffResult(true, "", false, label1, label2, n, m, unchangedCount, addedCount, removedCount, diff);
}

DiffResult Compare::computeVersionsDiff(const Version* v1, const Version* v2) const {
    if (v1 == nullptr || v2 == nullptr) {
        return DiffResult(false, "Cannot compare null Version pointer.", false, "", "", 0, 0, 0, 0, 0, {});
    }

    std::string label1 = "Version " + std::to_string(v1->getVersionId()) + " (" + v1->getTimestamp() + ")";
    std::string label2 = "Version " + std::to_string(v2->getVersionId()) + " (" + v2->getTimestamp() + ")";

    return computeContentsDiff(label1, v1->getContent(), label2, v2->getContent());
}

DiffResult Compare::computeFileVersionsDiff(const VersionHistory& history, int versionId1, int versionId2) const {
    const Version* v1 = history.searchVersionById(versionId1);
    if (v1 == nullptr) {
        return DiffResult(false, "Version " + std::to_string(versionId1) + " does not exist in history.", false, "", "", 0, 0, 0, 0, 0, {});
    }

    const Version* v2 = history.searchVersionById(versionId2);
    if (v2 == nullptr) {
        return DiffResult(false, "Version " + std::to_string(versionId2) + " does not exist in history.", false, "", "", 0, 0, 0, 0, 0, {});
    }

    return computeVersionsDiff(v1, v2);
}

bool Compare::compareContents(const std::string& label1, const std::string& content1,
                              const std::string& label2, const std::string& content2) const {
    DiffResult res = computeContentsDiff(label1, content1, label2, content2);

    std::cout << "\n============================================================\n";
    std::cout << "              VERSION COMPARISON (DIFF) REPORT              \n";
    std::cout << "============================================================\n";
    std::cout << " Comparing: [" << label1 << "] vs [" << label2 << "]\n";

    if (res.isIdentical()) {
        std::cout << " Status   : IDENTICAL\n";
        std::cout << " Result   : Both versions are completely identical (No differences).\n";
        std::cout << "============================================================\n\n";
        return true;
    }

    std::cout << " Status   : DIFFERENT (Changes detected)\n";
    std::cout << "\n[Line-by-Line Changes]:\n";
    std::cout << " Legend: [ ] Unchanged | [+] Added in Version 2 | [-] Removed from Version 1\n";
    std::cout << "------------------------------------------------------------\n";

    for (const auto& dl : res.getLines()) {
        if (dl.getOperation() == ' ') {
            std::cout << "     " << dl.getText() << "\n";
        } else if (dl.getOperation() == '+') {
            std::cout << "  +  " << dl.getText() << "\n";
        } else if (dl.getOperation() == '-') {
            std::cout << "  -  " << dl.getText() << "\n";
        }
    }

    std::cout << "------------------------------------------------------------\n";
    std::cout << "Summary:\n";
    std::cout << "  Total lines in " << label1 << " : " << res.getLinesV1() << "\n";
    std::cout << "  Total lines in " << label2 << " : " << res.getLinesV2() << "\n";
    std::cout << "  Unchanged lines       : " << res.getUnchangedCount() << "\n";
    std::cout << "  Added lines      (+)  : " << res.getAddedCount() << "\n";
    std::cout << "  Removed lines    (-)  : " << res.getRemovedCount() << "\n";
    std::cout << "============================================================\n\n";

    return false;
}

bool Compare::compareVersions(const Version* v1, const Version* v2) const {
    if (v1 == nullptr || v2 == nullptr) {
        std::cerr << "[Error] Cannot compare null Version pointer.\n";
        return false;
    }

    std::string label1 = "Version " + std::to_string(v1->getVersionId()) + " (" + v1->getTimestamp() + ")";
    std::string label2 = "Version " + std::to_string(v2->getVersionId()) + " (" + v2->getTimestamp() + ")";

    return compareContents(label1, v1->getContent(), label2, v2->getContent());
}

bool Compare::compareFileVersions(const VersionHistory& history, int versionId1, int versionId2) const {
    const Version* v1 = history.searchVersionById(versionId1);
    if (v1 == nullptr) {
        std::cerr << "[Error] Version " << versionId1 << " does not exist in history.\n";
        return false;
    }

    const Version* v2 = history.searchVersionById(versionId2);
    if (v2 == nullptr) {
        std::cerr << "[Error] Version " << versionId2 << " does not exist in history.\n";
        return false;
    }

    return compareVersions(v1, v2);
}

bool Compare::compareFiles(const std::string& filePath1, const std::string& filePath2) const {
    FileManager fm;
    if (!fm.fileExists(filePath1)) {
        std::cerr << "[Error] File '" << filePath1 << "' does not exist.\n";
        return false;
    }
    if (!fm.fileExists(filePath2)) {
        std::cerr << "[Error] File '" << filePath2 << "' does not exist.\n";
        return false;
    }

    std::string content1, content2;
    fm.readFile(filePath1, content1);
    fm.readFile(filePath2, content2);

    return compareContents(filePath1, content1, filePath2, content2);
}
