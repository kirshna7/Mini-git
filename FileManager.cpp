#include "FileManager.h"
#include <iostream>
#include <fstream>
#include <sstream>
#include <filesystem>
#include <cctype>
#include <algorithm>

namespace fs = std::filesystem;

FileManager::FileManager() : workspaceRoot("") {}

FileManager::~FileManager() {}

void FileManager::setWorkspaceRoot(const std::string& rootDir) {
    workspaceRoot = rootDir;
    while (!workspaceRoot.empty() && (workspaceRoot.back() == '/' || workspaceRoot.back() == '\\')) {
        workspaceRoot.pop_back();
    }
}

std::string FileManager::getWorkspaceRoot() const {
    return workspaceRoot;
}

bool FileManager::isValidFilename(const std::string& filename) const {
    if (filename.empty()) {
        std::cerr << "[Error] Filename cannot be empty.\n";
        return false;
    }

    bool hasNonSpace = false;
    for (char ch : filename) {
        if (!std::isspace(static_cast<unsigned char>(ch))) {
            hasNonSpace = true;
            break;
        }
    }
    if (!hasNonSpace) {
        std::cerr << "[Error] Filename cannot consist solely of spaces.\n";
        return false;
    }

    const std::string invalidChars = "<>:\"|?*";
    for (char ch : filename) {
        if (invalidChars.find(ch) != std::string::npos) {
            std::cerr << "[Error] Filename contains invalid character '" << ch << "'.\n";
            std::cerr << "        Disallowed characters: < > : \" | ? *\n";
            return false;
        }
    }

    if (filename == "." || filename == ".." || filename.find("../") != std::string::npos || filename.find("..\\") != std::string::npos) {
        std::cerr << "[Error] Invalid path traversal in filename.\n";
        return false;
    }

    return true;
}

bool FileManager::validateWorkspacePath(const std::string& filename, std::string& outError) const {
    if (filename.empty()) {
        outError = "Filename cannot be empty.";
        return false;
    }

    bool hasNonSpace = false;
    for (char ch : filename) {
        if (ch == '\0') {
            outError = "Filename contains null byte.";
            return false;
        }
        if (!std::isspace(static_cast<unsigned char>(ch))) {
            hasNonSpace = true;
        }
    }
    if (!hasNonSpace) {
        outError = "Filename cannot consist solely of spaces.";
        return false;
    }

    if (filename.front() == '/' || filename.front() == '\\' || filename.front() == '~') {
        outError = "Absolute or home-relative paths are not allowed.";
        return false;
    }

    if (filename.back() == '/' || filename.back() == '\\') {
        outError = "Filename cannot end with a directory separator.";
        return false;
    }

    const std::string invalidChars = "<>:\"|?*";
    for (char ch : filename) {
        if (invalidChars.find(ch) != std::string::npos) {
            outError = std::string("Filename contains invalid character '") + ch + "'.";
            return false;
        }
    }

    fs::path p(filename);
    for (const auto& part : p) {
        std::string s = part.string();
        if (s == "." || s == "..") {
            outError = "Path traversal sequences ('.' or '..') are not allowed.";
            return false;
        }
    }

    if (filename == "storage" || filename.rfind("storage/", 0) == 0 || filename.rfind("storage\\", 0) == 0 ||
        filename == ".git" || filename.rfind(".git/", 0) == 0 || filename.rfind(".git\\", 0) == 0) {
        outError = "Access to internal storage or git directories is not allowed.";
        return false;
    }

    return true;
}

std::string FileManager::resolveWorkspacePath(const std::string& filename) const {
    if (workspaceRoot.empty()) {
        return filename;
    }
    return workspaceRoot + "/" + filename;
}

bool FileManager::askConfirmation(const std::string& message) const {
    std::cout << message << " (y/n): ";
    char choice;
    std::cin >> choice;

    std::cin.ignore(10000, '\n');
    return (choice == 'y' || choice == 'Y');
}

bool FileManager::fileExists(const std::string& filename) const {
    if (filename.empty()) {
        return false;
    }
    std::ifstream testStream(filename);
    return testStream.good();
}

bool FileManager::createFile(const std::string& filename, bool forceOverwrite) {
    if (!isValidFilename(filename)) {
        return false;
    }

    if (fileExists(filename)) {
        if (!forceOverwrite) {
            std::cout << "[Warning] File '" << filename << "' already exists.\n";
            if (!askConfirmation("Do you want to overwrite it with an empty file?")) {
                std::cout << "[Info] File creation cancelled by user. Original file kept intact.\n";
                return false;
            }
        }
    }

    std::ofstream outFile(filename, std::ios::out | std::ios::trunc);
    if (!outFile.is_open()) {
        std::cerr << "[Error] Failed to create file '" << filename << "'. Please check folder permissions.\n";
        return false;
    }

    outFile.flush();
    outFile.close();

    std::cout << "[Success] File '" << filename << "' created successfully.\n";
    return true;
}

bool FileManager::writeFile(const std::string& filename, const std::string& content, bool forceOverwrite) {
    if (!isValidFilename(filename)) {
        return false;
    }

    if (fileExists(filename)) {
        if (!forceOverwrite) {
            std::cout << "[Warning] File '" << filename << "' already exists.\n";
            if (!askConfirmation("Do you want to overwrite its contents?")) {
                std::cout << "[Info] Write operation cancelled. Existing content preserved.\n";
                return false;
            }
        }
    }

    std::ofstream outFile(filename, std::ios::out | std::ios::trunc);
    if (!outFile.is_open()) {
        std::cerr << "[Error] Could not open file '" << filename << "' for writing.\n";
        return false;
    }

    outFile << content;
    if (outFile.fail()) {
        std::cerr << "[Error] An I/O error occurred while writing to '" << filename << "'.\n";
        outFile.close();
        return false;
    }

    outFile.flush();
    outFile.close();

    std::cout << "[Success] Content written and saved to '" << filename << "'.\n";
    return true;
}

bool FileManager::readAndDisplayFile(const std::string& filename) const {
    if (!isValidFilename(filename)) {
        return false;
    }

    if (!fileExists(filename)) {
        std::cerr << "[Error] Cannot read file '" << filename << "'. File does not exist.\n";
        return false;
    }

    std::ifstream inFile(filename, std::ios::in);
    if (!inFile.is_open()) {
        std::cerr << "[Error] Failed to open file '" << filename << "' for reading.\n";
        return false;
    }

    if (inFile.peek() == std::ifstream::traits_type::eof()) {
        std::cout << "[Notice] File '" << filename << "' is empty (0 bytes).\n";
        inFile.close();
        return true;
    }

    std::cout << "\n================ Content of " << filename << " ================\n";
    std::string line;
    int lineNumber = 1;
    while (std::getline(inFile, line)) {
        std::cout << lineNumber++ << " | " << line << "\n";
    }
    std::cout << "======================================================\n\n";

    inFile.close();
    return true;
}

bool FileManager::editFile(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite) {
    if (!isValidFilename(filename)) {
        return false;
    }

    if (!fileExists(filename)) {
        std::cerr << "[Error] Cannot edit '" << filename << "'. File does not exist.\n";
        return false;
    }

    if (appendMode) {
        std::fstream fileStream(filename, std::ios::in | std::ios::out | std::ios::app);
        if (!fileStream.is_open()) {
            std::cerr << "[Error] Failed to open '" << filename << "' for appending.\n";
            return false;
        }

        fileStream << newContent;
        if (!newContent.empty() && newContent.back() != '\n') {
            fileStream << "\n";
        }

        fileStream.flush();
        fileStream.close();

        std::cout << "[Success] Content appended to '" << filename << "'.\n";
        return true;
    } else {
        if (!forceOverwrite) {
            std::cout << "[Warning] You are about to replace all existing content in '" << filename << "'.\n";
            if (!askConfirmation("Are you sure you want to proceed?")) {
                std::cout << "[Info] Edit cancelled. Existing content preserved.\n";
                return false;
            }
        }

        std::fstream fileStream(filename, std::ios::in | std::ios::out | std::ios::trunc);
        if (!fileStream.is_open()) {
            std::cerr << "[Error] Failed to open '" << filename << "' for editing.\n";
            return false;
        }

        fileStream << newContent;
        fileStream.flush();
        fileStream.close();

        std::cout << "[Success] Content replaced in '" << filename << "'.\n";
        return true;
    }
}

bool FileManager::saveFile(const std::string& filename, const std::string& content) {
    if (!isValidFilename(filename)) {
        return false;
    }

    std::ofstream outFile(filename, std::ios::out | std::ios::trunc);
    if (!outFile.is_open()) {
        std::cerr << "[Error] Failed to open '" << filename << "' for saving.\n";
        return false;
    }

    outFile << content;
    outFile.flush();
    outFile.close();

    std::cout << "[Success] File '" << filename << "' permanently saved.\n";
    return true;
}

bool FileManager::readFile(const std::string& filename, std::string& outContent) const {
    outContent.clear();
    if (!fileExists(filename)) {
        return false;
    }

    std::ifstream inFile(filename, std::ios::in | std::ios::binary);
    if (!inFile.is_open()) {
        return false;
    }

    std::ostringstream buffer;
    buffer << inFile.rdbuf();
    outContent = buffer.str();

    inFile.close();
    return true;
}

bool FileManager::deleteFile(const std::string& filename) {
    if (!isValidFilename(filename) || !fileExists(filename)) {
        return false;
    }
    std::error_code ec;
    return fs::remove(filename, ec);
}

bool FileManager::copyFile(const std::string& source, const std::string& destination) {
    if (!fileExists(source)) {
        std::cerr << "[Error] Source file '" << source << "' does not exist.\n";
        return false;
    }

    std::ifstream srcFile(source, std::ios::in | std::ios::binary);
    if (!srcFile.is_open()) {
        std::cerr << "[Error] Could not open source file '" << source << "'.\n";
        return false;
    }

    std::ofstream destFile(destination, std::ios::out | std::ios::trunc | std::ios::binary);
    if (!destFile.is_open()) {
        std::cerr << "[Error] Could not open destination file '" << destination << "'.\n";
        srcFile.close();
        return false;
    }

    destFile << srcFile.rdbuf();

    srcFile.close();
    destFile.flush();
    destFile.close();

    return true;
}

bool FileManager::createDirectory(const std::string& path) {
    try {
        if (!fs::exists(path)) {
            return fs::create_directories(path);
        }
        return true;
    } catch (const std::exception& e) {
        std::cerr << "[Error] Failed to create directory: " << e.what() << "\n";
        return false;
    }
}

bool FileManager::workspaceFileExists(const std::string& filename) const {
    std::string err;
    if (!validateWorkspacePath(filename, err)) {
        return false;
    }
    return fileExists(resolveWorkspacePath(filename));
}

bool FileManager::createWorkspaceFile(const std::string& filename, bool forceOverwrite, std::string& outError) {
    if (!validateWorkspacePath(filename, outError)) {
        return false;
    }

    std::string fullPath = resolveWorkspacePath(filename);
    if (fileExists(fullPath) && !forceOverwrite) {
        outError = "File already exists.";
        return false;
    }

    fs::path parent = fs::path(fullPath).parent_path();
    if (!parent.empty() && !createDirectory(parent.string())) {
        outError = "Failed to create parent directories.";
        return false;
    }

    if (!createFile(fullPath, forceOverwrite)) {
        outError = "Failed to create file on disk.";
        return false;
    }
    return true;
}

bool FileManager::editWorkspaceFile(const std::string& filename, const std::string& newContent, bool appendMode, bool forceOverwrite, std::string& outError) {
    if (!validateWorkspacePath(filename, outError)) {
        return false;
    }

    std::string fullPath = resolveWorkspacePath(filename);
    if (!fileExists(fullPath)) {
        outError = "File does not exist.";
        return false;
    }

    if (!appendMode && !forceOverwrite) {
        outError = "Overwrite confirmation required.";
        return false;
    }

    if (!editFile(fullPath, newContent, appendMode, forceOverwrite)) {
        outError = "Failed to write updated content to file.";
        return false;
    }
    return true;
}

bool FileManager::saveWorkspaceFile(const std::string& filename, const std::string& content) {
    std::string err;
    if (!validateWorkspacePath(filename, err)) {
        return false;
    }
    std::string fullPath = resolveWorkspacePath(filename);
    fs::path parent = fs::path(fullPath).parent_path();
    if (!parent.empty()) {
        createDirectory(parent.string());
    }
    return saveFile(fullPath, content);
}

bool FileManager::readWorkspaceFile(const std::string& filename, std::string& outContent) const {
    std::string err;
    if (!validateWorkspacePath(filename, err)) {
        return false;
    }
    return readFile(resolveWorkspacePath(filename), outContent);
}

bool FileManager::deleteWorkspaceFile(const std::string& filename, std::string& outError) {
    if (!validateWorkspacePath(filename, outError)) {
        return false;
    }
    std::string fullPath = resolveWorkspacePath(filename);
    if (!fileExists(fullPath)) {
        outError = "File does not exist.";
        return false;
    }
    if (!deleteFile(fullPath)) {
        outError = "Failed to delete file.";
        return false;
    }
    return true;
}

std::vector<std::string> FileManager::listWorkspaceFiles() const {
    std::vector<std::string> results;
    std::string root = workspaceRoot.empty() ? "." : workspaceRoot;
    std::error_code ec;
    if (!fs::exists(root, ec)) {
        return results;
    }

    for (const auto& entry : fs::recursive_directory_iterator(root, ec)) {
        if (ec) break;
        if (!entry.is_regular_file()) continue;

        std::string rel = fs::relative(entry.path(), root, ec).generic_string();
        if (ec || rel.empty()) continue;

        if (workspaceRoot.empty()) {
            if (rel == "storage" || rel.rfind("storage/", 0) == 0 ||
                rel == ".git" || rel.rfind(".git/", 0) == 0) {
                continue;
            }
        }
        results.push_back(rel);
    }

    std::sort(results.begin(), results.end());
    return results;
}
