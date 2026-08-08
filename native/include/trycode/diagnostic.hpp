#pragma once

#include <cstddef>
#include <optional>
#include <string>
#include <string_view>

namespace trycode {

enum class DiagnosticPhase {
  protocol, project, lifecycle, dependency, compile, init, update, draw, tick, runtime, unknown
};
enum class DiagnosticSeverity { info, warning, error };

struct Diagnostic {
  DiagnosticPhase phase{DiagnosticPhase::unknown};
  DiagnosticSeverity severity{DiagnosticSeverity::error};
  std::string message;
  std::optional<std::string> source;
  std::optional<std::size_t> line;

  [[nodiscard]] std::string to_json() const;
};

[[nodiscard]] std::string_view to_string(DiagnosticPhase phase);
[[nodiscard]] std::string_view to_string(DiagnosticSeverity severity);
[[nodiscard]] std::string json_escape(std::string_view value);

}  // namespace trycode
