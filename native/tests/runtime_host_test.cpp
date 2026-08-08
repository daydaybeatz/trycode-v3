#include "trycode/project_document.hpp"
#include "trycode/runtime_host.hpp"
#include "trycode/script_runtime.hpp"

#include <cstdlib>
#include <iostream>
#include <string>

namespace {

int failures = 0;

void check(const bool condition, const std::string& message) {
  if (condition) return;
  std::cerr << "FAIL: " << message << '\n';
  ++failures;
}

}  // namespace

int main() {
  trycode::ProjectLoader loader;
  auto current = loader.load(TRYCODE_DEFAULT_FIXTURE, false);
  check(static_cast<bool>(current), "default fixture should load in strict mode");
  check(current && !current.project->legacy, "default fixture should not be legacy");

  auto legacy = loader.load(TRYCODE_LEGACY_FIXTURE, true);
  check(static_cast<bool>(legacy), "legacy fixture should load when allowed");
  check(legacy && legacy.project->legacy, "legacy fixture should be marked legacy");
  auto strict_legacy = loader.load(TRYCODE_LEGACY_FIXTURE, false);
  check(!strict_legacy, "legacy fixture should fail strict mode");

  auto malformed = loader.parse("{\"project\":", "malformed.json");
  check(!malformed, "malformed JSON should fail");
  check(malformed.diagnostic && malformed.diagnostic->phase == trycode::DiagnosticPhase::project,
        "malformed JSON should produce a project diagnostic");
  check(malformed.diagnostic && malformed.diagnostic->line == 1U,
        "malformed JSON should include its line");
  auto invalid_dimensions = loader.parse(
    R"({"project":{"tile_w":0,"tile_h":8,"map_w":1,"map_h":1},"palette":[],"spriteFolders":[],"sounds":[],"music":[],"codeFiles":[],"tileDefs":{},"maps":[]})",
    "invalid-dimensions.json");
  check(!invalid_dimensions, "non-positive project dimensions should fail");

  trycode::RuntimeHost host;
  check(host.protocol_info().version == 1, "native protocol version should be 1");
  check(!host.start(), "start should fail before project and code are loaded");
  check(current && host.sync_project(std::move(*current.project)), "project sync should succeed");
  check(host.snapshot().stage == trycode::RuntimeStage::project_synced,
        "sync should enter project_synced");
  check(host.snapshot().generation == 1U, "sync should increment generation");
  check(static_cast<bool>(host.load_code("function _draw() end")), "code load should succeed");
  check(static_cast<bool>(host.start("run")), "start should succeed after project and code");
  check(host.snapshot().active && host.snapshot().stage == trycode::RuntimeStage::running,
        "start should activate the runtime");
  check(static_cast<bool>(host.set_paused(true)), "active runtime should pause");
  check(host.snapshot().paused && host.snapshot().stage == trycode::RuntimeStage::paused,
        "pause should update state");
  check(static_cast<bool>(host.set_paused(false)), "paused runtime should resume");
  check(static_cast<bool>(host.set_active(false)), "running runtime should deactivate");
  check(!host.set_paused(true), "inactive runtime should reject pause");
  check(static_cast<bool>(host.reset()), "loaded runtime should reset");
  check(host.snapshot().stage == trycode::RuntimeStage::code_loaded &&
          host.snapshot().generation == 2U,
        "reset should return to code_loaded and increment generation");
  check(static_cast<bool>(host.shutdown()), "shutdown should succeed");
  check(host.snapshot().stage == trycode::RuntimeStage::stopped,
        "shutdown should enter stopped");
  check(!host.load_code("again"), "stopped runtime should reject code load");

  auto empty_code_project = loader.load(TRYCODE_DEFAULT_FIXTURE, false);
  trycode::RuntimeHost empty_code_host;
  check(empty_code_project && empty_code_host.sync_project(std::move(*empty_code_project.project)),
        "second host project sync should succeed");
  check(static_cast<bool>(empty_code_host.load_code("")), "empty source should still count as loaded code");
  check(static_cast<bool>(empty_code_host.start()), "empty loaded source should start the lifecycle shell");
  check(static_cast<bool>(empty_code_host.reset()), "empty loaded source should reset");

  trycode::ScriptRuntime scripts;
  if (!trycode::ScriptRuntime::available()) {
    const auto unavailable = scripts.load({{"main.lua", "function _init() end"}});
    check(!unavailable, "unavailable LuaJIT should reject script loading");
    check(unavailable.diagnostic && unavailable.diagnostic->phase == trycode::DiagnosticPhase::dependency,
          "unavailable LuaJIT should produce a dependency diagnostic");
  } else {
    const std::vector<trycode::ScriptSource> sources{
      {"first.lua", "events = {}\nfunction _init() table.insert(events, 'init') cls() end"},
      {"main.lua", "function _tick() assert(clock() == 1.25) table.insert(events, 'tick') end\n"
                   "function _update() table.insert(events, 'update') end\n"
                   "function _draw() table.insert(events, 'draw') end"}
    };
    check(static_cast<bool>(scripts.load(sources)), "LuaJIT should load ordered source files");
    check(scripts.trace() == std::vector<std::string>({"_init", "cls"}),
          "LuaJIT load should invoke _init and record cls");
    check(static_cast<bool>(scripts.frame(1.25)), "LuaJIT deterministic frame should run");
    check(scripts.trace() == std::vector<std::string>({"_init", "cls", "_tick"}),
          "_tick should take precedence over _update and _draw");
    scripts.reset();
    check(scripts.trace().empty(), "script reset should discard VM trace state");
    auto syntax_error = scripts.load({{"broken.lua", "function _draw( end"}});
    check(!syntax_error, "invalid Lua should fail loading");
    check(syntax_error.diagnostic && syntax_error.diagnostic->phase == trycode::DiagnosticPhase::compile,
          "invalid Lua should produce a compile diagnostic");
    check(syntax_error.diagnostic && syntax_error.diagnostic->source == "broken.lua",
          "Lua syntax diagnostic should preserve source identity");
  }

  if (failures == 0) std::cout << "native runtime foundation tests passed\n";
  return failures == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}
