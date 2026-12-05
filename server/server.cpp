/**
 * MiniGit HTTP API Server
 *
 * NOTE: Initial deployment model is SINGLE-USER (one shared in-memory MiniGit
 * repository protected by a std::mutex). Multi-tenant / per-user isolation is
 * outside the scope of this initial version.
 */

#include <cstdlib>
#include <iostream>
#include <mutex>
#include <string>
#include <vector>

#include "include/httplib.h"
#include "include/json.hpp"

#include "../MiniGit.h"

using json = nlohmann::json;

namespace {

std::string getEnvOrDefault(const char* name, const std::string& fallback) {
    const char* val = std::getenv(name);
    if (val == nullptr || std::string(val).empty()) {
        return fallback;
    }
    return std::string(val);
}

json serializeVersion(const Version* v) {
    return json{
        {"versionId", v->getVersionId()},
        {"filename", v->getFilename()},
        {"timestamp", v->getTimestamp()},
        {"content", v->getContent()}
    };
}

json serializeVersionsList(const VersionHistory& history) {
    json arr = json::array();
    Version* current = history.getHead();
    while (current != nullptr) {
        arr.push_back(serializeVersion(current));
        current = current->getNext();
    }
    return arr;
}

json serializeStack(const ActionStack& stack) {
    json arr = json::array();
    StackNode* current = stack.getTop();
    while (current != nullptr) {
        arr.push_back(json{
            {"filename", current->getFilename()},
            {"description", current->getDescription()},
            {"content", current->getContent()}
        });
        current = current->getNext();
    }
    return arr;
}

json buildFilesArray(MiniGit& repo) {
    json arr = json::array();
    const auto filenames = repo.listWorkspaceFiles();
    for (const auto& name : filenames) {
        std::string content;
        repo.getFileManager().readWorkspaceFile(name, content);
        arr.push_back(json{
            {"name", name},
            {"content", content}
        });
    }
    return arr;
}

json buildFullState(MiniGit& repo) {
    return json{
        {"files", buildFilesArray(repo)},
        {"versions", serializeVersionsList(repo.getHistory())},
        {"undoStack", serializeStack(repo.getUndoRedo().getUndoStack())},
        {"redoStack", serializeStack(repo.getUndoRedo().getRedoStack())}
    };
}

void sendJson(httplib::Response& res, int status, const json& body) {
    res.status = status;
    res.set_content(body.dump(), "application/json");
}

void sendError(httplib::Response& res, int status, const std::string& message) {
    sendJson(res, status, json{{"error", message}});
}

bool parseJsonBody(const httplib::Request& req, httplib::Response& res, json& outBody) {
    if (req.body.empty()) {
        outBody = json::object();
        return true;
    }
    try {
        outBody = json::parse(req.body);
        if (!outBody.is_object()) {
            sendError(res, 400, "Request body must be a JSON object.");
            return false;
        }
        return true;
    } catch (const json::parse_error& e) {
        sendError(res, 400, std::string("Invalid JSON body: ") + e.what());
        return false;
    }
}

bool authorizeStorageAdmin(const httplib::Request& req, httplib::Response& res) {
    const char* configuredToken = std::getenv("MINIGIT_ADMIN_TOKEN");
    if (configuredToken == nullptr || std::string(configuredToken).empty()) {
        sendError(res, 403, "Storage management endpoints require MINIGIT_ADMIN_TOKEN to be configured on the server.");
        return false;
    }

    std::string expected(configuredToken);
    std::string provided = req.get_header_value("X-Admin-Token");
    if (provided.empty()) {
        std::string authHeader = req.get_header_value("Authorization");
        const std::string prefix = "Bearer ";
        if (authHeader.rfind(prefix, 0) == 0) {
            provided = authHeader.substr(prefix.size());
        }
    }

    if (provided.empty() || provided != expected) {
        sendError(res, 401, "Unauthorized: invalid or missing storage admin token.");
        return false;
    }
    return true;
}

} // namespace

int main() {
    const std::string host = getEnvOrDefault("HOST", "0.0.0.0");
    const int port = std::stoi(getEnvOrDefault("PORT", "8080"));
    const std::string dataDir = getEnvOrDefault("MINIGIT_DATA_DIR", "data");
    const std::string corsOrigin = getEnvOrDefault("CORS_ORIGIN", "*");

    MiniGit repo(dataDir + "/workspace", dataDir + "/storage");
    std::mutex repoMutex;

    httplib::Server svr;

    svr.set_pre_routing_handler([&corsOrigin](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", corsOrigin);
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token");
        if (req.method == "OPTIONS") {
            res.status = 204;
            return httplib::Server::HandlerResponse::Handled;
        }
        return httplib::Server::HandlerResponse::Unhandled;
    });

    // Health check
    svr.Get("/api/health", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        sendJson(res, 200, json{
            {"ok", true},
            {"mode", "single-user"},
            {"versions", repo.getHistory().getTotalVersions()}
        });
    });

    // Full initial state hydration
    svr.Get("/api/state", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        sendJson(res, 200, buildFullState(repo));
    });

    // List workspace files
    svr.Get("/api/files", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        sendJson(res, 200, json{{"files", buildFilesArray(repo)}});
    });

    // Read single file content
    svr.Get("/api/files/content", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("name")) {
            sendError(res, 400, "Missing query parameter 'name'.");
            return;
        }
        std::string name = req.get_param_value("name");
        std::lock_guard<std::mutex> lock(repoMutex);

        std::string err;
        if (!repo.getFileManager().validateWorkspacePath(name, err)) {
            sendError(res, 400, err);
            return;
        }
        if (!repo.getFileManager().workspaceFileExists(name)) {
            sendError(res, 404, "File '" + name + "' does not exist.");
            return;
        }
        std::string content;
        if (!repo.getFileManager().readWorkspaceFile(name, content)) {
            sendError(res, 500, "Failed to read file '" + name + "'.");
            return;
        }
        sendJson(res, 200, json{{"name", name}, {"content", content}});
    });

    // Create new file
    svr.Post("/api/files", [&](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;

        if (!body.contains("name") || !body["name"].is_string()) {
            sendError(res, 400, "Missing string field 'name'.");
            return;
        }
        std::string name = body["name"].get<std::string>();
        bool overwrite = body.value("overwrite", false);
        std::string initialContent = body.value("content", "");

        std::lock_guard<std::mutex> lock(repoMutex);
        std::string err;
        if (!repo.getFileManager().validateWorkspacePath(name, err)) {
            sendError(res, 400, err);
            return;
        }
        if (repo.getFileManager().workspaceFileExists(name) && !overwrite) {
            sendError(res, 409, "File '" + name + "' already exists.");
            return;
        }

        if (!repo.createNewFileWithError(name, true, err)) {
            sendError(res, 400, err);
            return;
        }
        if (!initialContent.empty()) {
            if (!repo.getFileManager().saveWorkspaceFile(name, initialContent)) {
                sendError(res, 500, "File created, but failed to write initial content.");
                return;
            }
        }

        std::string content;
        repo.getFileManager().readWorkspaceFile(name, content);
        sendJson(res, 201, json{
            {"file", {{"name", name}, {"content", content}}},
            {"files", buildFilesArray(repo)}
        });
    });

    // Edit existing file (Records undo state + writes append/replace)
    svr.Put("/api/files", [&](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;

        if (!body.contains("name") || !body["name"].is_string() ||
            !body.contains("content") || !body["content"].is_string()) {
            sendError(res, 400, "Missing required string fields 'name' and 'content'.");
            return;
        }
        std::string name = body["name"].get<std::string>();
        std::string newContent = body["content"].get<std::string>();
        bool appendMode = body.value("appendMode", false);
        bool overwrite = body.value("overwrite", true);

        std::lock_guard<std::mutex> lock(repoMutex);
        std::string err;
        if (!repo.getFileManager().validateWorkspacePath(name, err)) {
            sendError(res, 400, err);
            return;
        }
        if (!repo.getFileManager().workspaceFileExists(name)) {
            sendError(res, 404, "File '" + name + "' does not exist.");
            return;
        }
        if (!appendMode && !overwrite) {
            sendError(res, 409, "Explicit overwrite confirmation required for replace mode.");
            return;
        }

        if (!repo.editExistingFileWithError(name, newContent, appendMode, true, err)) {
            sendError(res, 400, err);
            return;
        }
        repo.saveProjectData();

        std::string updatedContent;
        repo.getFileManager().readWorkspaceFile(name, updatedContent);
        sendJson(res, 200, json{
            {"file", {{"name", name}, {"content", updatedContent}}},
            {"files", buildFilesArray(repo)},
            {"undoStack", serializeStack(repo.getUndoRedo().getUndoStack())},
            {"redoStack", serializeStack(repo.getUndoRedo().getRedoStack())}
        });
    });

    // Delete workspace file
    svr.Delete("/api/files", [&](const httplib::Request& req, httplib::Response& res) {
        std::string name;
        if (req.has_param("name")) {
            name = req.get_param_value("name");
        } else {
            json body;
            if (!parseJsonBody(req, res, body)) return;
            if (body.contains("name") && body["name"].is_string()) {
                name = body["name"].get<std::string>();
            }
        }

        if (name.empty()) {
            sendError(res, 400, "Missing file 'name'.");
            return;
        }

        std::lock_guard<std::mutex> lock(repoMutex);
        std::string err;
        if (!repo.getFileManager().validateWorkspacePath(name, err)) {
            sendError(res, 400, err);
            return;
        }
        if (!repo.getFileManager().workspaceFileExists(name)) {
            sendError(res, 404, "File '" + name + "' does not exist.");
            return;
        }
        if (!repo.deleteWorkspaceFile(name, err)) {
            sendError(res, 400, err);
            return;
        }

        sendJson(res, 200, json{
            {"deleted", name},
            {"files", buildFilesArray(repo)}
        });
    });

    // Get / search / sort version history
    svr.Get("/api/versions", [&](const httplib::Request& req, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);

        if (req.has_param("sortBy")) {
            std::string sortBy = req.get_param_value("sortBy");
            if (sortBy == "id-asc") repo.getSearchEngine().sortById(repo.getHistory(), true);
            else if (sortBy == "id-desc") repo.getSearchEngine().sortById(repo.getHistory(), false);
            else if (sortBy == "time-asc") repo.getSearchEngine().sortByTimestamp(repo.getHistory(), true);
            else if (sortBy == "time-desc") repo.getSearchEngine().sortByTimestamp(repo.getHistory(), false);
            else {
                sendError(res, 400, "Invalid sortBy value. Use id-asc, id-desc, time-asc, or time-desc.");
                return;
            }
        }

        std::string query = req.has_param("query") ? req.get_param_value("query") : "";
        std::string searchType = req.has_param("searchType") ? req.get_param_value("searchType") : "filename";
        std::string filterFilename = req.has_param("filename") ? req.get_param_value("filename") : "";

        json versionsArr = json::array();

        if (!query.empty()) {
            if (searchType == "id") {
                try {
                    int id = std::stoi(query);
                    Version* v = repo.getSearchEngine().searchById(repo.getHistory(), id);
                    if (v != nullptr) versionsArr.push_back(serializeVersion(v));
                } catch (...) {
                    sendError(res, 400, "Version ID search query must be a valid integer.");
                    return;
                }
            } else if (searchType == "filename") {
                auto matches = repo.getSearchEngine().searchByFilename(repo.getHistory(), query);
                for (Version* v : matches) versionsArr.push_back(serializeVersion(v));
            } else if (searchType == "keyword") {
                auto matches = repo.getSearchEngine().searchByKeyword(repo.getHistory(), query);
                for (Version* v : matches) versionsArr.push_back(serializeVersion(v));
            } else {
                sendError(res, 400, "Invalid searchType. Use id, filename, or keyword.");
                return;
            }
        } else if (!filterFilename.empty()) {
            auto matches = repo.getSearchEngine().searchByFilename(repo.getHistory(), filterFilename);
            for (Version* v : matches) versionsArr.push_back(serializeVersion(v));
        } else {
            versionsArr = serializeVersionsList(repo.getHistory());
        }

        sendJson(res, 200, json{{"versions", versionsArr}});
    });

    // Save new version (commit)
    svr.Post("/api/versions", [&](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;

        if (!body.contains("name") || !body["name"].is_string()) {
            sendError(res, 400, "Missing required string field 'name'.");
            return;
        }
        std::string name = body["name"].get<std::string>();

        std::lock_guard<std::mutex> lock(repoMutex);
        std::string err;
        if (!repo.getFileManager().validateWorkspacePath(name, err)) {
            sendError(res, 400, err);
            return;
        }
        if (!repo.getFileManager().workspaceFileExists(name)) {
            sendError(res, 404, "File '" + name + "' does not exist.");
            return;
        }

        Version* v = repo.saveNewVersionResult(name, err);
        if (v == nullptr) {
            if (err == "No changes to commit.") {
                sendJson(res, 409, json{{"error", err}, {"code", "NO_CHANGES"}});
                return;
            }
            sendError(res, 400, err.empty() ? "Failed to commit version." : err);
            return;
        }
        repo.saveProjectData();

        sendJson(res, 201, json{
            {"version", serializeVersion(v)},
            {"versions", serializeVersionsList(repo.getHistory())}
        });
    });

    // Sort version history in-place (Bubble Sort)
    svr.Post("/api/versions/sort", [&](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;

        std::string criteria = body.value("criteria", "id");
        bool ascending = body.value("ascending", true);

        std::lock_guard<std::mutex> lock(repoMutex);
        if (criteria == "id") {
            repo.getSearchEngine().sortById(repo.getHistory(), ascending);
        } else if (criteria == "timestamp") {
            repo.getSearchEngine().sortByTimestamp(repo.getHistory(), ascending);
        } else {
            sendError(res, 400, "Invalid sort criteria. Use 'id' or 'timestamp'.");
            return;
        }

        sendJson(res, 200, json{{"versions", serializeVersionsList(repo.getHistory())}});
    });

    // Restore previous version
    svr.Post("/api/versions/restore", [&](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;

        if (!body.contains("versionId") || !body["versionId"].is_number_integer()) {
            sendError(res, 400, "Missing integer field 'versionId'.");
            return;
        }
        int versionId = body["versionId"].get<int>();

        std::lock_guard<std::mutex> lock(repoMutex);
        Version* targetVer = repo.getHistory().searchVersionById(versionId);
        if (targetVer == nullptr) {
            sendError(res, 404, "Version " + std::to_string(versionId) + " does not exist.");
            return;
        }

        std::string targetFilename = body.value("targetFilename", targetVer->getFilename());
        std::string err;
        if (!repo.restorePreviousVersionWithError(versionId, targetFilename, err)) {
            sendError(res, 400, err);
            return;
        }
        repo.saveProjectData();

        sendJson(res, 200, json{
            {"restoredFromId", versionId},
            {"targetFilename", targetFilename},
            {"files", buildFilesArray(repo)},
            {"versions", serializeVersionsList(repo.getHistory())},
            {"undoStack", serializeStack(repo.getUndoRedo().getUndoStack())},
            {"redoStack", serializeStack(repo.getUndoRedo().getRedoStack())}
        });
    });

    // Delete a version from VersionHistory (supports ?id=N, JSON body, or /api/versions/N)
    auto handleDeleteVersion = [&](int versionId, httplib::Response& res) {
        if (versionId <= 0) {
            sendError(res, 400, "Version ID must be a positive integer.");
            return;
        }

        std::lock_guard<std::mutex> lock(repoMutex);
        if (repo.getHistory().searchVersionById(versionId) == nullptr) {
            sendError(res, 404, "Version " + std::to_string(versionId) + " does not exist.");
            return;
        }

        std::string err;
        if (!repo.deleteVersion(versionId, err)) {
            int code = 400;
            if (err.rfind("Cannot delete the currently active/latest", 0) == 0) {
                code = 409;
            } else if (err.find("is missing from storage") != std::string::npos ||
                       err.find("does not exist") != std::string::npos) {
                code = 404;
            } else if (err.rfind("Failed to delete", 0) == 0) {
                code = 500;
            }
            sendError(res, code, err);
            return;
        }
        repo.saveProjectData();

        sendJson(res, 200, json{
            {"deletedVersionId", versionId},
            {"versions", serializeVersionsList(repo.getHistory())}
        });
    };

    svr.Delete("/api/versions", [&](const httplib::Request& req, httplib::Response& res) {
        int versionId = -1;
        bool hasId = false;

        if (req.has_param("id")) {
            try {
                versionId = std::stoi(req.get_param_value("id"));
                hasId = true;
            } catch (...) {
                sendError(res, 400, "Query parameter 'id' must be a valid integer.");
                return;
            }
        } else if (!req.body.empty()) {
            json body;
            if (!parseJsonBody(req, res, body)) return;
            if (body.contains("versionId") && body["versionId"].is_number_integer()) {
                versionId = body["versionId"].get<int>();
                hasId = true;
            }
        }

        if (!hasId || versionId <= 0) {
            sendError(res, 400, "Missing or invalid integer 'id' / 'versionId'.");
            return;
        }
        handleDeleteVersion(versionId, res);
    });

    svr.Delete(R"(/api/versions/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        int versionId = -1;
        try {
            versionId = std::stoi(req.matches[1]);
        } catch (...) {
            sendError(res, 400, "Invalid version ID in URL path.");
            return;
        }
        handleDeleteVersion(versionId, res);
    });

    // Compare two versions using C++ LCS engine
    svr.Get("/api/compare", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("v1") || !req.has_param("v2")) {
            sendError(res, 400, "Missing required query parameters 'v1' and 'v2'.");
            return;
        }

        int v1 = 0;
        int v2 = 0;
        try {
            v1 = std::stoi(req.get_param_value("v1"));
            v2 = std::stoi(req.get_param_value("v2"));
        } catch (...) {
            sendError(res, 400, "Parameters 'v1' and 'v2' must be valid integers.");
            return;
        }

        std::lock_guard<std::mutex> lock(repoMutex);
        DiffResult diff = repo.getComparator().computeFileVersionsDiff(repo.getHistory(), v1, v2);
        if (!diff.isValid()) {
            sendError(res, 404, diff.getErrorMessage());
            return;
        }

        json linesArr = json::array();
        for (const auto& dl : diff.getLines()) {
            linesArr.push_back(json{
                {"operation", std::string(1, dl.getOperation())},
                {"text", dl.getText()},
                {"lineNumberV1", dl.getLineNumberV1()},
                {"lineNumberV2", dl.getLineNumberV2()}
            });
        }

        sendJson(res, 200, json{
            {"identical", diff.isIdentical()},
            {"label1", diff.getLabel1()},
            {"label2", diff.getLabel2()},
            {"linesV1", diff.getLinesV1()},
            {"linesV2", diff.getLinesV2()},
            {"unchangedCount", diff.getUnchangedCount()},
            {"addedCount", diff.getAddedCount()},
            {"removedCount", diff.getRemovedCount()},
            {"lines", linesArr}
        });
    });

    // Stack inspection
    svr.Get("/api/stacks", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        sendJson(res, 200, json{
            {"canUndo", repo.getUndoRedo().canUndo()},
            {"canRedo", repo.getUndoRedo().canRedo()},
            {"undoStack", serializeStack(repo.getUndoRedo().getUndoStack())},
            {"redoStack", serializeStack(repo.getUndoRedo().getRedoStack())}
        });
    });

    // Undo
    svr.Post("/api/undo", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        if (!repo.getUndoRedo().canUndo()) {
            sendError(res, 400, "Nothing to undo. Undo stack is empty.");
            return;
        }
        if (!repo.undo()) {
            sendError(res, 500, "Undo operation failed.");
            return;
        }
        repo.saveProjectData();
        sendJson(res, 200, buildFullState(repo));
    });

    // Redo
    svr.Post("/api/redo", [&](const httplib::Request&, httplib::Response& res) {
        std::lock_guard<std::mutex> lock(repoMutex);
        if (!repo.getUndoRedo().canRedo()) {
            sendError(res, 400, "Nothing to redo. Redo stack is empty.");
            return;
        }
        if (!repo.redo()) {
            sendError(res, 500, "Redo operation failed.");
            return;
        }
        repo.saveProjectData();
        sendJson(res, 200, buildFullState(repo));
    });

    // Storage management endpoints (admin-token protected)
    svr.Post("/api/storage/save", [&](const httplib::Request& req, httplib::Response& res) {
        if (!authorizeStorageAdmin(req, res)) return;
        std::lock_guard<std::mutex> lock(repoMutex);
        if (!repo.saveProjectData()) {
            sendError(res, 500, "Failed to save project data to storage.");
            return;
        }
        sendJson(res, 200, json{
            {"ok", true},
            {"versions", repo.getHistory().getTotalVersions()}
        });
    });

    svr.Post("/api/storage/load", [&](const httplib::Request& req, httplib::Response& res) {
        if (!authorizeStorageAdmin(req, res)) return;
        std::lock_guard<std::mutex> lock(repoMutex);
        if (!repo.loadProjectData()) {
            sendError(res, 404, "No saved repository storage found or failed to load.");
            return;
        }
        sendJson(res, 200, buildFullState(repo));
    });

    std::cout << "[MiniGit Server] Listening on http://" << host << ":" << port
              << " (dataDir=" << dataDir << ", mode=single-user)\n";
    svr.listen(host, port);
    return 0;
}
