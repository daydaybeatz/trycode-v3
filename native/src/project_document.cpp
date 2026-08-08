#include "trycode/project_document.hpp"

#include <cmath>
#include <fstream>
#include <iterator>
#include <sstream>
#include <string_view>

namespace trycode {
namespace {

ProjectLoadResult failure(std::string message, const std::string& source,
                          const std::optional<std::size_t> line = std::nullopt) {
  return {std::nullopt, Diagnostic{DiagnosticPhase::project, DiagnosticSeverity::error,
                                   std::move(message), source, line}};
}

bool has_type(const json::Value::Object& object, const std::string_view key,
              const bool expect_array) {
  const auto iterator = object.find(key);
  if (iterator == object.end()) return false;
  return expect_array ? iterator->second.array() != nullptr : iterator->second.object() != nullptr;
}

}  // namespace

ProjectLoadResult ProjectLoader::load(const std::filesystem::path& path,
                                      const bool allow_legacy) const {
  std::ifstream stream(path, std::ios::binary);
  if (!stream) return failure("unable to open project document", path.string());
  const std::string source{std::istreambuf_iterator<char>(stream),
                           std::istreambuf_iterator<char>()};
  return parse(source, path.string(), allow_legacy);
}

ProjectLoadResult ProjectLoader::parse(std::string source, std::string source_name,
                                       const bool allow_legacy) const {
  auto parsed = json::parse(source);
  if (!parsed) {
    return failure("invalid JSON: " + parsed.error->message, source_name,
                   parsed.error->line);
  }
  const auto* root = parsed.value->object();
  if (!root) return failure("project document root must be an object", source_name);

  constexpr std::string_view arrays[] = {
    "palette", "spriteFolders", "sounds", "music", "codeFiles", "maps"
  };
  for (const auto key : arrays) {
    if (!has_type(*root, key, true)) {
      return failure("project." + std::string(key) + " must be an array", source_name);
    }
  }
  constexpr std::string_view objects[] = {"project", "tileDefs"};
  for (const auto key : objects) {
    if (!has_type(*root, key, false)) {
      return failure("project." + std::string(key) + " must be an object", source_name);
    }
  }

  const auto& dimensions = *root->at("project").object();
  constexpr std::string_view dimension_keys[] = {"tile_w", "tile_h", "map_w", "map_h"};
  for (const auto key : dimension_keys) {
    const auto iterator = dimensions.find(key);
    const double* value = iterator == dimensions.end() ? nullptr : iterator->second.number();
    if (value == nullptr || *value < 1.0 || std::floor(*value) != *value) {
      return failure("project.project." + std::string(key) +
                     " must be a positive integer", source_name);
    }
  }

  const bool legacy = root->find("settings") == root->end();
  if (legacy && !allow_legacy) {
    return failure("project.settings must be an object", source_name);
  }
  if (!legacy && !has_type(*root, "settings", false)) {
    return failure("project.settings must be an object", source_name);
  }

  const auto& code_files = *root->at("codeFiles").array();
  std::vector<ScriptSource> sources;
  sources.reserve(code_files.size());
  for (std::size_t index = 0; index < code_files.size(); ++index) {
    const auto* file = code_files[index].object();
    if (file == nullptr || file->find("name") == file->end() ||
        file->find("content") == file->end() || file->at("name").string() == nullptr ||
        file->at("content").string() == nullptr) {
      return failure("project.codeFiles[" + std::to_string(index) +
                       "] must contain string name and content", source_name);
    }
    sources.push_back({*file->at("name").string(), *file->at("content").string()});
  }

  return {ProjectDocument{std::move(*parsed.value), std::move(source_name), legacy,
                          std::move(sources)},
          std::nullopt};
}

}  // namespace trycode
