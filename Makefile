# Makefile for Mini Git (C++)
CXX = clang++
CXXFLAGS = -std=c++17 -Wall -Wextra

CORE_SRCS = MiniGit.cpp FileManager.cpp Version.cpp VersionHistory.cpp UndoRedo.cpp Compare.cpp Search.cpp
SRCS = main.cpp $(CORE_SRCS)
SERVER_SRCS = server/server.cpp $(CORE_SRCS)

TARGET = minigit
SERVER_TARGET = minigit-server

all: $(TARGET)

$(TARGET): $(SRCS)
	$(CXX) $(CXXFLAGS) $(SRCS) -o $(TARGET)

$(SERVER_TARGET): $(SERVER_SRCS)
	$(CXX) $(CXXFLAGS) -Iserver/include -pthread $(SERVER_SRCS) -o $(SERVER_TARGET)

clean:
	rm -f $(TARGET) $(SERVER_TARGET)

run: $(TARGET)
	./$(TARGET)

run-server: $(SERVER_TARGET)
	./$(SERVER_TARGET)
