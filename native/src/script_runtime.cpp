#include "trycode/script_runtime.hpp"

#include <algorithm>
#include <cstddef>
#include <memory>
#include <regex>
#include <string>
#include <utility>

#if TRYCODE_HAS_LUAJIT
#include <lua.hpp>
#endif

namespace trycode {
namespace {

ScriptResult dependency_unavailable() {
  return {false, Diagnostic{DiagnosticPhase::dependency, DiagnosticSeverity::error,
    "LuaJIT 2.1 is unavailable; configure with TRYCODE_LUAJIT_ROOT or install its development package",
    std::nullopt, std::nullopt}};
}

#if TRYCODE_HAS_LUAJIT
Diagnostic lua_diagnostic(lua_State* state, const DiagnosticPhase phase,
                          const std::string_view fallback_source) {
  const char* raw = lua_tostring(state, -1);
  const std::string message = raw == nullptr ? "unknown LuaJIT error" : raw;
  std::optional<std::string> source;
  std::optional<std::size_t> line;
  const std::regex location(R"((?:\[string ")?@?([^\]":]+\.lua)(?:"\])?:(\d+):)");
  std::smatch match;
  if (std::regex_search(message, match, location)) {
    source = match[1].str();
    line = static_cast<std::size_t>(std::stoull(match[2].str()));
  } else if (!fallback_source.empty()) {
    source = std::string(fallback_source);
  }
  return {phase, DiagnosticSeverity::error, message, std::move(source), line};
}
#endif

}  // namespace

class ScriptRuntime::Implementation {
 public:
#if TRYCODE_HAS_LUAJIT
  lua_State* state{nullptr};
#endif
  double time_seconds{0.0};
  std::vector<std::string> calls;

  ~Implementation() { close(); }

  void close() {
#if TRYCODE_HAS_LUAJIT
    if (state != nullptr) lua_close(state);
    state = nullptr;
#endif
    calls.clear();
    time_seconds = 0.0;
  }

#if TRYCODE_HAS_LUAJIT
  static Implementation* self(lua_State* state) {
    return static_cast<Implementation*>(lua_touserdata(state, lua_upvalueindex(1)));
  }

  static int clock(lua_State* state) {
    lua_pushnumber(state, self(state)->time_seconds);
    return 1;
  }

  static int record_cls(lua_State* state) {
    self(state)->calls.emplace_back("cls");
    return 0;
  }

  void register_function(const char* name, lua_CFunction function) {
    lua_pushlightuserdata(state, this);
    lua_pushcclosure(state, function, 1);
    lua_setglobal(state, name);
  }

  bool has_function(const char* name) {
    lua_getglobal(state, name);
    const bool present = lua_isfunction(state, -1) != 0;
    lua_pop(state, 1);
    return present;
  }

  ScriptResult call(const char* name, const DiagnosticPhase phase) {
    lua_getglobal(state, name);
    if (lua_isfunction(state, -1) == 0) {
      lua_pop(state, 1);
      return {true, std::nullopt};
    }
    calls.emplace_back(name);
    if (lua_pcall(state, 0, 0, 0) != 0) {
      auto diagnostic = lua_diagnostic(state, phase, {});
      lua_pop(state, 1);
      return {false, std::move(diagnostic)};
    }
    return {true, std::nullopt};
  }
#endif
};

ScriptRuntime::ScriptRuntime() : implementation_(std::make_unique<Implementation>()) {}
ScriptRuntime::~ScriptRuntime() = default;
ScriptRuntime::ScriptRuntime(ScriptRuntime&&) noexcept = default;
ScriptRuntime& ScriptRuntime::operator=(ScriptRuntime&&) noexcept = default;

bool ScriptRuntime::available() {
#if TRYCODE_HAS_LUAJIT
  return true;
#else
  return false;
#endif
}

std::string_view ScriptRuntime::engine_name() {
#if TRYCODE_HAS_LUAJIT
  return "LuaJIT 2.1";
#else
  return "unavailable";
#endif
}

ScriptResult ScriptRuntime::load(const std::vector<ScriptSource>& sources) {
  implementation_->close();
#if !TRYCODE_HAS_LUAJIT
  (void)sources;
  return dependency_unavailable();
#else
  implementation_->state = luaL_newstate();
  if (implementation_->state == nullptr) {
    return {false, Diagnostic{DiagnosticPhase::runtime, DiagnosticSeverity::error,
      "LuaJIT state allocation failed", std::nullopt, std::nullopt}};
  }
  luaL_openlibs(implementation_->state);
  implementation_->register_function("clock", &Implementation::clock);
  implementation_->register_function("cls", &Implementation::record_cls);

  for (const auto& source : sources) {
    const std::string chunk_name = "@" + source.name;
    if (luaL_loadbuffer(implementation_->state, source.content.data(), source.content.size(),
                        chunk_name.c_str()) != 0) {
      auto diagnostic = lua_diagnostic(implementation_->state, DiagnosticPhase::compile, source.name);
      lua_pop(implementation_->state, 1);
      return {false, std::move(diagnostic)};
    }
    if (lua_pcall(implementation_->state, 0, 0, 0) != 0) {
      auto diagnostic = lua_diagnostic(implementation_->state, DiagnosticPhase::compile, source.name);
      lua_pop(implementation_->state, 1);
      return {false, std::move(diagnostic)};
    }
  }
  return implementation_->call("_init", DiagnosticPhase::init);
#endif
}

ScriptResult ScriptRuntime::frame(const double time_seconds) {
#if !TRYCODE_HAS_LUAJIT
  (void)time_seconds;
  return dependency_unavailable();
#else
  if (implementation_->state == nullptr) {
    return {false, Diagnostic{DiagnosticPhase::lifecycle, DiagnosticSeverity::error,
      "script load is required before frame", std::nullopt, std::nullopt}};
  }
  implementation_->time_seconds = time_seconds;
  if (implementation_->has_function("_tick")) {
    return implementation_->call("_tick", DiagnosticPhase::tick);
  }
  if (auto update = implementation_->call("_update", DiagnosticPhase::update); !update) return update;
  return implementation_->call("_draw", DiagnosticPhase::draw);
#endif
}

void ScriptRuntime::reset() { implementation_->close(); }
const std::vector<std::string>& ScriptRuntime::trace() const { return implementation_->calls; }

}  // namespace trycode
