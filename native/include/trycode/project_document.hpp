#pragma once

#include "trycode/diagnostic.hpp"
#include "trycode/json.hpp"

#include <filesystem>
#include <optional>
#include <string>
#include <vector>

namespace trycode {

struct ScriptSource {
  std::string name;
  std::string content;
};

struct ProjectDocument {
  json::Value root;
  std::filesystem::path source_path;
  bool legacy{false};
  std::vector<ScriptSource> code_files;
};

struct ProjectLoadResult {
  std::optional<ProjectDocument> project;
  std::optional<Diagnostic> diagnostic;
  [[nodiscard]] explicit operator bool() const { return project.has_value(); }
};

class ProjectLoader {
 public:
  [[nodiscard]] ProjectLoadResult load(const std::filesystem::path& path,
                                       bool allow_legacy = true) const;
  [[nodiscard]] ProjectLoadResult parse(std::string source,
                                        std::string source_name,
                                        bool allow_legacy = true) const;
};

}  // namespace trycode
