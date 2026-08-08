#pragma once

#include "trycode/diagnostic.hpp"
#include "trycode/project_document.hpp"
#include "trycode/script_runtime.hpp"

#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace trycode {

inline constexpr int runtime_protocol_version = 1;

enum class RuntimeStage { empty, project_synced, code_loaded, running, paused, stopped };

struct ProtocolInfo {
  int version{runtime_protocol_version};
  std::vector<std::string> capabilities;
  [[nodiscard]] std::string to_json() const;
};

struct RuntimeSnapshot {
  RuntimeStage stage{RuntimeStage::empty};
  bool active{false};
  bool paused{false};
  unsigned int generation{0};
};

struct CommandResult {
  bool ok{false};
  std::optional<Diagnostic> diagnostic;
  [[nodiscard]] explicit operator bool() const { return ok; }
};

class RuntimeHost {
 public:
  [[nodiscard]] ProtocolInfo protocol_info() const;
  [[nodiscard]] const RuntimeSnapshot& snapshot() const { return snapshot_; }
  [[nodiscard]] const std::optional<ProjectDocument>& project() const { return project_; }

  CommandResult sync_project(ProjectDocument project);
  CommandResult load_code(std::string source);
  CommandResult start(std::string_view mode = "run");
  CommandResult set_active(bool active);
  CommandResult set_paused(bool paused);
  CommandResult reset();
  CommandResult frame(double time_seconds);
  CommandResult shutdown();

 private:
  RuntimeSnapshot snapshot_;
  std::optional<ProjectDocument> project_;
  std::string source_;
  bool code_loaded_{false};
  ScriptRuntime scripts_;

  [[nodiscard]] CommandResult reject(std::string message) const;
};

[[nodiscard]] std::string_view to_string(RuntimeStage stage);

}  // namespace trycode
