# Stage 5A: LuaJIT bridge foundation

**Status:** complete with dependency limitation
**Checkpoint date:** 2026-08-07
**Scope:** establish the native scripting ownership and compile both bridge paths;
actual LuaJIT execution conformance is deferred because no LuaJIT library or
headers are available in the environment and outbound dependency downloads are
blocked.

## Why Stage 5 is split

Stage 5 requires executing fixtures in LuaJIT. Repository inspection found no
LuaJIT executable, headers, library, or pkg-config entry. The Ubuntu package
catalog identifies LuaJIT 2.1 revision `c525bcb`, but both package installation
and official-source downloads fail through the environment's network proxy with
HTTP 403 responses.

Substituting Fengari, standard Lua, or a home-grown interpreter would invalidate
the architecture. Vendoring an unverified copy would also violate the dependency
policy. This checkpoint therefore completes the permanent scripting boundary and
honestly keeps execution conformance as the next task rather than claiming a
LuaJIT test that did not run.

## What changed

### Dependency discovery and pin

`native/dependencies.lock.json` records LuaJIT 2.1, target source revision
`c525bcb`, the corresponding Ubuntu package revision, upstream, license, and the
CMake root option. CMake:

- discovers `lua.hpp`, `luajit.h`, and the LuaJIT library through standard paths
  or `TRYCODE_LUAJIT_ROOT`;
- rejects pre-2.1 headers;
- exposes `TRYCODE_REQUIRE_LUAJIT=ON` for production/conformance builds; and
- keeps the project/protocol shell buildable with a clear warning and structured
  dependency errors when LuaJIT is absent.

The fallback is not a second VM and does not pretend to execute Lua.

### Scripting ownership

`ScriptRuntime` is a move-only C++ interface with a private implementation. It
owns the Lua state, closes it deterministically, and exposes load, frame, reset,
availability, engine identity, and a headless call trace.

The enabled bridge:

- opens a fresh LuaJIT state for each load/reset generation;
- loads `codeFiles` in project order with `@filename` chunk identities;
- calls `_init` after all files load;
- uses `_tick` when defined, otherwise `_update` followed by `_draw`, matching the
  browser backend;
- registers a deterministic `clock()` and recording `cls()` compatibility slice;
- records callback order for headless tests; and
- translates compile/init/tick/update/draw errors into structured diagnostics,
  retaining source and line when LuaJIT supplies them.

`ProjectDocument` now owns ordered `ScriptSource` values instead of forcing the
native host to rediscover them in generic JSON.

### Host integration

When LuaJIT is available, `RuntimeHost::start` creates and initializes scripting
state from the validated project. `frame(time)` requires an active running host
and supplies an explicit deterministic clock. Reset, project resync, and shutdown
destroy scripting state. The host advertises `scripting.luajit` only when the
real dependency is linked.

## Validation performed

- The normal no-LuaJIT build exercises structured dependency failure and all
  existing project/lifecycle behavior.
- A declaration-only `lua.hpp` test stub compiles the enabled bridge branch on
  every test build. It never links, ships, or simulates behavior; it exists only
  to catch C++/Lua C API declaration mistakes while the real dependency is absent.
- Conditional native tests are already defined for ordered multi-file loading,
  `_init`, recording `cls`, `_tick` precedence, deterministic frame time, reset,
  and syntax diagnostic source identity. They execute automatically when CMake
  discovers real LuaJIT.

## Compatibility decisions

- Standard libraries are currently opened to match the browser baseline. A
  sandbox policy remains required before untrusted native project execution.
- Source files execute in order as separate named chunks. This improves diagnostics
  over browser concatenation while retaining shared globals.
- Top-level execution failures are classified as compile-phase load failures;
  callback failures use their callback phase.
- The initial compatibility slice intentionally does not implement rendering.
  `cls` records intent only; Stage 6 will consume commands through a renderer.
- LuaJIT absence is a dependency diagnostic, never a silent fallback to another
  language runtime.

## Remaining work: Stage 5B

**Single highest-priority task:** make the pinned LuaJIT 2.1 dependency available,
configure with `TRYCODE_REQUIRE_LUAJIT=ON`, and complete real execution
conformance before beginning rendering.

Required continuation:

1. Build on Linux with the pinned LuaJIT revision and run all conditional tests.
2. Correct any C API, linking, error-format, or Lua 5.1 semantic differences found
   by actual execution.
3. Add fixtures for `_update` plus `_draw`, runtime callback failures, multi-file
   cross-references, deterministic `clock`, and repeated host reset/start.
4. Verify the same pinned source build with MSVC-compatible Windows tooling and
   AppleClang/macOS, documenting platform-specific LuaJIT build steps.
5. Decide and test which standard libraries remain open in trusted and untrusted
   project modes.

### Stage 5B acceptance criteria

- `TRYCODE_REQUIRE_LUAJIT=ON` configures, builds, and tests against the pinned
  dependency.
- A real LuaJIT VM executes `_init` and deterministic frames.
- Callback order and named source diagnostics match the compatibility contract.
- Reset/reload tests prove VM ownership is leak-free and deterministic.
- Only then is the project ready for Stage 6 rendering.

## Baton for the next response

Read this file, `native/dependencies.lock.json`,
`native/include/trycode/script_runtime.hpp`, and
`native/src/script_runtime.cpp`. First inspect whether LuaJIT 2.1 has become
available. If it has, configure with `TRYCODE_REQUIRE_LUAJIT=ON` and complete the
Stage 5B tests above. If it remains unavailable, do not start rendering or claim
Stage 5 complete; report the same external dependency blocker precisely.

**The project is ready for the Stage 5B LuaJIT conformance continuation, not yet
for Stage 6.**
