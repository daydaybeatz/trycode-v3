#pragma once

#include "trycode/diagnostic.hpp"
#include "trycode/project_document.hpp"

#include <memory>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace trycode {

struct ScriptResult {
  bool ok{false};
  std::optional<Diagnostic> diagnostic;
  [[nodiscard]] explicit operator bool() const { return ok; }
};

class ScriptRuntime {
 public:
  ScriptRuntime();
  ~ScriptRuntime();
  ScriptRuntime(ScriptRuntime&&) noexcept;
  ScriptRuntime& operator=(ScriptRuntime&&) noexcept;
  ScriptRuntime(const ScriptRuntime&) = delete;
  ScriptRuntime& operator=(const ScriptRuntime&) = delete;

  [[nodiscard]] static bool available();
  [[nodiscard]] static std::string_view engine_name();
  ScriptResult load(const std::vector<ScriptSource>& sources);
  ScriptResult frame(double time_seconds);
  void reset();
  [[nodiscard]] const std::vector<std::string>& trace() const;

 private:
  class Implementation;
  std::unique_ptr<Implementation> implementation_;
};

}  // namespace trycode

