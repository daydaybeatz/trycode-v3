#include "trycode/diagnostic.hpp"

#include <iomanip>
#include <sstream>
#include <string_view>

namespace trycode {

std::string_view to_string(const DiagnosticPhase phase) {
  switch (phase) {
    case DiagnosticPhase::protocol: return "protocol";
    case DiagnosticPhase::project: return "project";
    case DiagnosticPhase::lifecycle: return "lifecycle";
    case DiagnosticPhase::dependency: return "dependency";
    case DiagnosticPhase::compile: return "compile";
    case DiagnosticPhase::init: return "init";
    case DiagnosticPhase::update: return "update";
    case DiagnosticPhase::draw: return "draw";
    case DiagnosticPhase::tick: return "tick";
    case DiagnosticPhase::runtime: return "runtime";
    case DiagnosticPhase::unknown: return "unknown";
  }
  return "unknown";
}

std::string_view to_string(const DiagnosticSeverity severity) {
  switch (severity) {
    case DiagnosticSeverity::info: return "info";
    case DiagnosticSeverity::warning: return "warning";
    case DiagnosticSeverity::error: return "error";
  }
  return "error";
}

std::string json_escape(const std::string_view value) {
  std::ostringstream output;
  for (const char raw_character : value) {
    const auto character = static_cast<unsigned char>(raw_character);
    switch (character) {
      case '"': output << "\\\""; break;
      case '\\': output << "\\\\"; break;
      case '\b': output << "\\b"; break;
      case '\f': output << "\\f"; break;
      case '\n': output << "\\n"; break;
      case '\r': output << "\\r"; break;
      case '\t': output << "\\t"; break;
      default:
        if (character < 0x20U) {
          output << "\\u" << std::hex << std::setw(4) << std::setfill('0')
                 << static_cast<unsigned int>(character) << std::dec;
        } else {
          output << static_cast<char>(character);
        }
    }
  }
  return output.str();
}

std::string Diagnostic::to_json() const {
  std::ostringstream output;
  output << "{\"protocolVersion\":1,\"phase\":\"" << to_string(phase)
         << "\",\"severity\":\"" << to_string(severity)
         << "\",\"message\":\"" << json_escape(message) << "\",\"source\":";
  if (source) output << "\"" << json_escape(*source) << "\"";
  else output << "null";
  output << ",\"line\":";
  if (line) output << *line;
  else output << "null";
  output << "}";
  return output.str();
}

}  // namespace trycode
