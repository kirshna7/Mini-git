#ifndef VERSION_H
#define VERSION_H

#include <string>



class Version {
private:
    int versionId;           
    std::string filename;     
    std::string content;      
    std::string timestamp;     
    Version* next;             

public:
   
    Version(int id, const std::string& fname, const std::string& fileContent, const std::string& timeStr);


    ~Version();

    
    int getVersionId() const;
    std::string getFilename() const;
    std::string getContent() const;
    std::string getTimestamp() const;
    Version* getNext() const;

 
    void setNext(Version* nextNode);
    void setVersionId(int id);
    void setFilename(const std::string& fname);
    void setContent(const std::string& fileContent);
    void setTimestamp(const std::string& timeStr);

    
    void swapData(Version* other);

   
    void printDetails() const;
};

#endif 
