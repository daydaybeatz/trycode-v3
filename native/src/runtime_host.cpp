#include "trycode/runtime_host.hpp"

#include <sstream>
#include <utility>

namespace trycode {

std::string_view to_string(const RuntimeStage stage) {
  switch (stage) {
    case RuntimeStage::empty: return "empty";
    case RuntimeStage::project_synced: return "project_synced";
    case RuntimeStage::code_loaded: return "code_loaded";
    case RuntimeStage::running: return "running";
    case RuntimeStage::paused: return "paused";
    case RuntimeStage::stopped: return "stopped";
  }
  return "empty";
}

std::string ProtocolInfo::to_json() const {
  std::ostringstream output;
  output << "{\"protocolVersion\":" << version << ",\"capabilities\":[";
  for (std::size_t index = 0; index < capabilities.size(); ++index) {
    if (index != 0U) output << ',';
    output << '"' << json_escape(capabilities[index]) << '"';
  }
  output << "]}";
  return output.str();
}

ProtocolInfo RuntimeHost::protocol_info() const {
  std::vector<std::string> capabilities{"native.headless", "project.json"};
  if (ScriptRuntime::available()) capabilities.emplace_back("scripting.luajit");
  return {runtime_protocol_version, std::move(capabilities)};
}

CommandResult RuntimeHost::reject(std::string message) const {
  return {false, Diagnostic{DiagnosticPhase::lifecycle, DiagnosticSeverity::error,
                            std::move(message), std::nullopt, std::nullopt}};
}

CommandResult RuntimeHost::sync_project(ProjectDocument project) {
  if (snapshot_.stage == RuntimeStage::stopped) return reject("runtime has been shut down");
  project_ = std::move(project);
  source_.clear();
  code_loaded_ = false;
  scripts_.reset();
  snapshot_.stage = RuntimeStage::project_synced;
  snapshot_.active = false;
  snapshot_.paused = false;
  ++snapshot_.generation;
  return {true, std::nullopt};
}

CommandResult RuntimeHost::load_code(std::string source) {
  if (snapshot_.stage == RuntimeStage::stopped) return reject("runtime has been shut down");
  if (!project_) return reject("project.sync is required before code.load");
  source_ = std::move(source);
  code_loaded_ = true;
  snapshot_.stage = RuntimeStage::code_loaded;
  snapshot_.active = false;
  snapshot_.paused = false;
  return {true, std::nullopt};
}

CommandResult RuntimeHost::start(const std::string_view mode) {
  if (!project_) return reject("project.sync is required before runtime.start");
  if (snapshot_.stage != RuntimeStage::code_loaded) return reject("code.load is required before runtime.start");
  if (mode != "run" && mode != "load") return reject("runtime.start mode must be 'run' or 'load'");
  if (ScriptRuntime::available()) {
    auto loaded = scripts_.load(project_->code_files);
    if (!loaded) return {false, std::move(loaded.diagnostic)};
  }
  snapshot_.stage = RuntimeStage::running;
  snapshot_.active = true;
  snapshot_.paused = false;
  return {true, std::nullopt};
}

CommandResult RuntimeHost::set_active(const bool active) {
  if (snapshot_.stage != RuntimeStage::running && snapshot_.stage != RuntimeStage::paused) {
    return reject("runtime must be started before runtime.active");
  }
  snapshot_.active = active;
  if (!active) {
    snapshot_.paused = false;
    snapshot_.stage = RuntimeStage::running;
  }
  return {true, std::nullopt};
}

CommandResult RuntimeHost::set_paused(const bool paused) {
  if ((snapshot_.stage != RuntimeStage::running && snapshot_.stage != RuntimeStage::paused) ||
      !snapshot_.active) {
    return reject("an active runtime is required before runtime.paused");
  }
  snapshot_.paused = paused;
  snapshot_.stage = paused ? RuntimeStage::paused : RuntimeStage::running;
  return {true, std::nullopt};
}

CommandResult RuntimeHost::reset() {
  if (!project_ || !code_loaded_) return reject("project.sync and code.load are required before runtime.reset");
  if (snapshot_.stage == RuntimeStage::stopped) return reject("runtime has been shut down");
  snapshot_.stage = RuntimeStage::code_loaded;
  snapshot_.active = false;
  snapshot_.paused = false;
  ++snapshot_.generation;
  scripts_.reset();
  return {true, std::nullopt};
}

CommandResult RuntimeHost::frame(const double time_seconds) {
  if (snapshot_.stage != RuntimeStage::running || !snapshot_.active) {
    return reject("an active running runtime is required before frame");
  }
  if (!ScriptRuntime::available()) return reject("LuaJIT scripting is unavailable");
  auto result = scripts_.frame(time_seconds);
  return {result.ok, std::move(result.diagnostic)};
}

CommandResult RuntimeHost::shutdown() {
  snapshot_.stage = RuntimeStage::stopped;
  snapshot_.active = false;
  snapshot_.paused = false;
  source_.clear();
  code_loaded_ = false;
  project_.reset();
  scripts_.reset();
  return {true, std::nullopt};
}

}  // namespace trycode
