#ifndef UNDOREDO_H
#define UNDOREDO_H

#include <string>
#include "FileManager.h"


class StackNode {
private:
    std::string filename;          
    std::string content;           
    std::string description;       
    StackNode* next;               

public:
    StackNode(const std::string& fname, const std::string& fileContent, const std::string& desc);
    ~StackNode();

    // Getters
    std::string getFilename() const;
    std::string getContent() const;
    std::string getDescription() const;
    StackNode* getNext() const;

    // Setter
    void setNext(StackNode* nextNode);
};


class ActionStack {
private:
    StackNode* topNode;            
    int stackSize;               

public:
    ActionStack();
    ~ActionStack();

    
    void push(const std::string& fname, const std::string& fileContent, const std::string& desc);

    
    bool pop(std::string& outFilename, std::string& outContent, std::string& outDescription);

    
    bool peek(std::string& outFilename, std::string& outContent, std::string& outDescription) const;

   
    bool isEmpty() const;

   
    int size() const;

   
    StackNode* getTop() const;


    void clear();

   
    void displayStack(const std::string& stackName) const;
};


class UndoRedoManager {
private:
    ActionStack undoStack;
    ActionStack redoStack;

public:
    UndoRedoManager();
    ~UndoRedoManager();

   
    void recordEdit(const std::string& filename, const std::string& oldContent, const std::string& description);

   
    void pushUndoRaw(const std::string& filename, const std::string& content, const std::string& description);
    void pushRedoRaw(const std::string& filename, const std::string& content, const std::string& description);


    bool undo(FileManager& fileManager);

   
    bool redo(FileManager& fileManager);

    const ActionStack& getUndoStack() const;
    const ActionStack& getRedoStack() const;

 
    bool canUndo() const;
    bool canRedo() const;


    void clearAll();

    void printStatus() const;
};

#endif 
