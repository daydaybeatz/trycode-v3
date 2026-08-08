# TRY-CODE V3 migration

This directory is the durable handoff log for the incremental V2-to-V3
migration. Each stage records observed repository facts, decisions, compatibility
constraints, validation performed, and the next single task. The editor must
remain usable between stages.

## Checkpoints

| Stage | Status | Result | Next task |
| --- | --- | --- | --- |
| [1 — repository audit and roadmap](stage-01-repository-audit.md) | Complete | The V2 monolith, data model, runtime API, dependencies, risks, and migration sequence are documented. | Completed in Stage 2. |
| [2 — runtime contract and characterization](stage-02-runtime-contract.md) | Complete | A versioned protocol, RuntimeClient adapter, project fixtures, structured diagnostics, and automated checks now protect the extraction seam. | Completed in Stage 3. |
| [3 — browser runtime extraction](stage-03-browser-runtime-extraction.md) | Complete | The browser backend is outside the editor monolith, receives explicit dependencies, and exposes debug operations through the protocol. | Completed in Stage 4. |
| [4 — native runtime foundation](stage-04-native-foundation.md) | Complete | A headless C++20/CMake host validates projects, reports protocol capabilities and diagnostics, and enforces deterministic lifecycle transitions. | Continued in Stage 5A. |
| [5A — LuaJIT bridge foundation](stage-05a-luajit-bridge-foundation.md) | Complete with dependency limitation | The pinned/discoverable LuaJIT boundary, ordered sources, callback dispatcher, host integration, diagnostics, and enabled-branch compile check are present. | Supply LuaJIT 2.1 and complete execution conformance before rendering. |

## Standing migration rules

1. Preserve the project document and Lua-facing API unless a versioned adapter
   explicitly handles the difference.
2. Put new implementations behind stable contracts; do not make the editor
   know whether its runtime is browser or native.
3. Keep the browser editor runnable at every checkpoint.
4. Add characterization tests before extracting behavior from the monolith.
5. Record decisions and intentionally deferred work in the stage checkpoint.
