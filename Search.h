#ifndef SEARCH_H
#define SEARCH_H

#include <string>
#include <vector>
#include "Version.h"
#include "VersionHistory.h"


class Search {
public:
    Search();
    ~Search();


  
    Version* searchById(const VersionHistory& history, int versionId) const;

  
    std::vector<Version*> searchByFilename(const VersionHistory& history, const std::string& filename) const;

    
    std::vector<Version*> searchByKeyword(const VersionHistory& history, const std::string& keyword) const;

  
    void sortById(VersionHistory& history, bool ascending = true) const;


    void sortByTimestamp(VersionHistory& history, bool ascending = true) const;

   
    void displaySorted(const VersionHistory& history, const std::string& criteria, bool ascending) const;
};

#endif
