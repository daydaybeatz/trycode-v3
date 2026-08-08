# Stage 4: native runtime foundation

**Status:** complete
**Checkpoint date:** 2026-08-07
**Scope:** add a permanent headless native host without starting LuaJIT,
rendering, input, audio, or desktop packaging.

## Why this changed

Stages 2 and 3 established a stable editor/runtime control contract and isolated
the browser backend. TRY-CODE still had no native code in the working tree. The
next dependency was therefore a platform-neutral native core capable of proving
project ingestion, protocol identity, diagnostics, and lifecycle ownership
before any device or scripting library dictates the architecture.

## What replaced it

A CMake project now builds:

- `trycode_core`, a static C++20 library containing structured diagnostics, a
  dependency-free JSON/project boundary, and runtime lifecycle state;
- `trycode_native`, a thin headless command-line host; and
- `trycode_native_tests`, deterministic native characterization tests.

The language decision and dependency policy are recorded in `native/README.md`.
C++20 provides explicit value/optional/variant ownership with no mandatory
third-party runtime dependency, while interfaces remain small and unsurprising.

## Protocol and project behavior

The host reports Runtime Protocol version 1 with the additive capabilities
`native.headless` and `project.json`. It deliberately advertises no graphics,
audio, input, Lua, inspector, or profiler capability.

The project loader parses JSON and validates the same top-level structural shape
as the JavaScript characterization boundary: project dimensions, tiles,
collections, code-file name/content fields, and strict-versus-legacy settings.
It reads filesystem paths only at the loader edge; the runtime host receives an
owned `ProjectDocument`, not browser storage concepts.

Project and lifecycle failures are emitted as structured JSON diagnostics with
protocol version, phase, severity, original message, optional source, and
optional line. Protocol v1 now includes the additive `protocol`, `project`, and
`lifecycle` phases used by native backends.

## Deterministic lifecycle

The headless host enforces these permanent state rules:

1. `project.sync` owns a validated project, clears old source, and increments the
   generation.
2. `code.load` requires a project and records that code was supplied, including
   a valid empty source.
3. `runtime.start` requires both prior operations and enters active/running.
4. `runtime.paused` requires an active started runtime.
5. Deactivation clears pause without destroying the loaded generation.
6. `runtime.reset` returns to code-loaded state and increments generation.
7. Shutdown releases project/source ownership and permanently rejects further
   load operations for that host instance.

No frame callback occurs yet. These transitions establish the shell LuaJIT will
enter in Stage 5.

## Validation added

- CMake configures with warnings enabled and compiler extensions disabled.
- CTest validates unit behavior, protocol JSON output, and the shared default
  project fixture.
- Native tests cover current and legacy projects, strict legacy rejection,
  malformed JSON diagnostics, invalid ordering, pause/resume/deactivation,
  reset generations, shutdown, and empty source handling.
- The CLI supports protocol information, project validation, and a deterministic
  lifecycle exercise.
- `npm run check` now runs browser/Node checks followed by configure, native
  build, and CTest through `scripts/check-native.sh`.

## Compatibility decisions

- Runtime Protocol v1 was extended additively rather than version-bumped: new
  capabilities and diagnostic phases do not alter existing command payloads.
- The native project loader accepts the representative legacy fixture by default
  and offers strict validation for tests and future migration tooling.
- The native JSON representation remains behind `ProjectLoader`; runtime
  subsystems should receive compiled domain data rather than query JSON directly.
- Empty Lua source is considered loaded. Script validity belongs to the future
  LuaJIT bridge, not lifecycle bookkeeping.
- No native editor transport was selected. The CLI is a test/platform shell, not
  a temporary IPC design.

## Remaining concerns

- Linux builds were exercised with GCC 13 and Clang 17; Windows/MSVC and
  macOS/AppleClang still need CI.
- The structural JSON parser intentionally does not provide serialization or
  Unicode normalization. It can be replaced behind `ProjectLoader` if schema
  requirements outgrow it.
- Protocol constants currently exist in JSON, JavaScript, and C++; generation or
  stronger cross-language validation should be considered before protocol v2.
- The project model is structurally validated but not yet compiled into packed
  native sprites, maps, audio assets, or settings.
- The HTML editor has no native process transport yet.

## Stage 5 assignment (next highest priority)

**Single objective:** embed LuaJIT in `trycode_core`, execute project Lua through
the existing lifecycle, and implement the smallest compatibility slice needed to
run `_init` and deterministic update/draw callbacks headlessly.

### Required work

1. Select and pin LuaJIT with a documented cross-platform build/update strategy.
   Keep it isolated behind a scripting interface owned by the native core.
2. Preserve LuaJIT/Lua 5.1 stack discipline through RAII guards or equally clear
   explicit conventions; convert all VM errors to structured diagnostics.
3. Load ordered `codeFiles` with source identities rather than concatenating away
   filenames. Define behavior for syntax, `_init`, `_tick`, `_update`, and `_draw`
   failures.
4. Register only a minimal headless compatibility slice: safe utility functions,
   clock control suitable for deterministic tests, and no-op/recording graphics
   commands sufficient to characterize callback order. Do not implement a native
   renderer in this stage.
5. Add cross-VM fixtures/tests for lifecycle callback selection (`_tick` versus
   `_update` plus `_draw`), error source/line reporting, helper loading, and reset.
6. Keep the browser suite and native project/lifecycle tests passing.

### Acceptance criteria

- A fixture executes `_init` and at least one deterministic frame in LuaJIT.
- Callback order matches the existing browser rules.
- Lua errors produce structured file/line diagnostics without crashing or
  leaking the VM.
- Repeated reset recreates scripting state deterministically.
- No window, GPU renderer, platform input, audio device, or packaging work is
  introduced.

## Baton for the next response

Read this checkpoint, `native/README.md`, `native/include/trycode/runtime_host.hpp`,
the Lua API inventory in `protocol/runtime-v1.json`, and the browser backend's
build/callback code. Inspect available LuaJIT packages and upstream build options
before selecting dependency acquisition. Implement only the scripting bridge and
headless callback characterization; leave rendering for Stage 6.

**The project is ready for Stage 5.**
