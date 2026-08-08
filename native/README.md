# TRY-CODE native runtime foundation

This directory contains the production-runtime foundation. It is intentionally
headless: Stage 4 establishes portable ownership, project loading, protocol
identity, diagnostics, and lifecycle behavior before LuaJIT or platform devices
are introduced.

## Language and build baseline

The native runtime uses **C++20** and **CMake 3.20 or newer**.

C++ was selected over C because deterministic ownership, value-based results,
filesystem paths, tagged JSON values, and optional diagnostics can be expressed
with the standard library without a home-grown object system or mandatory third-
party runtime dependency. C++20 is a conservative baseline across current GCC,
Clang, AppleClang, and MSVC releases; engine-facing APIs should still favor
simple values and explicit ownership rather than template-heavy abstractions.

Initial supported build families are:

- Windows with current MSVC;
- macOS with current AppleClang; and
- Linux with current GCC or Clang.

Linux is exercised with GCC and Clang in the current repository environment.
Platform support is not considered complete until CI builds each family.

## Build and test

```sh
cmake -S . -B build/native -DBUILD_TESTING=ON
cmake --build build/native --parallel
ctest --test-dir build/native --output-on-failure
```

Or run the repository wrapper:

```sh
npm run check:native
```

The `trycode_native` executable currently supports:

```sh
build/native/native/trycode_native --info
build/native/native/trycode_native --validate tests/fixtures/default-project.json
build/native/native/trycode_native --exercise tests/fixtures/default-project.json
```

Output is one JSON object per invocation. Diagnostics use the Runtime Protocol
fields `protocolVersion`, `phase`, `severity`, `message`, `source`, and `line`.

## Ownership

- `include/trycode` contains public native interfaces.
- `src/json.cpp` is a dependency-free structural JSON parser used at the project
  boundary. Runtime subsystems consume validated documents rather than editor
  persistence APIs.
- `project_document.*` owns file reading and compatibility-shape validation.
- `runtime_host.*` owns protocol identity and deterministic lifecycle state.
- `main.cpp` is a thin headless platform/CLI shell.
- `tests` characterizes project compatibility and lifecycle transitions.

## Dependency policy

Core code should prefer the C++ standard library. New third-party dependencies
must have a clear subsystem owner, pinned version, compatible license, and a
documented update path. Platform, graphics, audio, LuaJIT, and asset-decoder
dependencies must be isolated behind interfaces; none should be reachable from
the project document or protocol core.

The structural JSON parser is deliberately small and does not serialize or
transform project content. If future schema work requires full Unicode
normalization, JSON serialization, or high-throughput parsing, replace it behind
the `ProjectLoader` boundary rather than spreading a JSON library across the
engine.

LuaJIT is the first optional native dependency. The target 2.1 revision/package
is recorded in `dependencies.lock.json`; it could not be downloaded in this
environment. CMake searches normal platform paths or
an explicit prefix:

```sh
cmake -S . -B build/native -DTRYCODE_LUAJIT_ROOT=/path/to/luajit \
  -DTRYCODE_REQUIRE_LUAJIT=ON
```

Without LuaJIT, the headless project/protocol shell still builds and returns a
structured dependency diagnostic from script operations. Production and Stage 5
conformance builds must set `TRYCODE_REQUIRE_LUAJIT=ON`; the fallback is for
continued browser/native-foundation development, not an alternative scripting
engine.

## Deliberately not implemented

- validated LuaJIT execution in the current dependency-limited environment;
- graphics, windows, input, audio, threading, or filesystem saves;
- IPC transport to the HTML editor;
- optional inspector/profiler commands;
- packed runtime assets or schema migrations; and
- desktop packaging.

The scripting boundary, ordered-source loader, callback dispatcher, and error
translation are present, but execution conformance remains gated on making the
pinned LuaJIT development package available to the build.
