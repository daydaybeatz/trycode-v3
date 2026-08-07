# Stage 2: runtime contract and characterization

**Status:** complete
**Checkpoint date:** 2026-08-07
**Scope:** establish the permanent editor/runtime seam without replacing a
runtime subsystem or changing the editor workflow.

## Why this changed

Stage 1 found that the editor called the browser runtime through an informal
object facade, but both sides still relied on shared globals and undocumented
payloads. Native work against that facade would have made browser implementation
details part of the native API. Stage 2 makes the facade explicit and testable
while retaining the existing Fengari/Canvas/Web Audio backend.

## What replaced it

The editor now owns a `RuntimeClient`. The client validates the backend lifecycle
surface, normalizes primitive command arguments, rejects project snapshots that
cannot cross a transport, delegates to the legacy in-process backend, and keeps
the most recent legacy error as a structured diagnostic. Inspector and profiler
operations temporarily pass through the same client so no editor functionality
needs to bypass the boundary.

The contract is recorded in `protocol/runtime-v1.json`. Version 1 identifies:

- nine lifecycle/control commands;
- ready, diagnostic, and state events;
- browser backend capabilities;
- valid diagnostic phases; and
- the currently known Lua callbacks and API grouped by subsystem.

The JSON file is the machine-readable compatibility inventory. The small
JavaScript client deliberately contains only the protocol version and behavior
needed at runtime; an automated check prevents its version from drifting from
the manifest.

## Characterization baseline

Two small project fixtures now establish the external document expectations:

1. `default-project.json` represents the current complete shape across code,
   settings, palette, sprite, tile/map, SFX, music, and runtime layout data.
2. `legacy-project.json` represents a project without the newer `settings`
   object and verifies that legacy mode accepts it without rewriting its data.

`project-document.js` supplies intentionally conservative structural validation
and lossless JSON round trips. It does not replace the monolith's
`ensureProjectData` migrator yet. Moving that large, mutation-heavy function in
this stage would combine the contract task with a separate schema-migration task.

Node's built-in test runner covers command delegation, backend requirements,
transport-serializable project payloads, diagnostic conversion, strict/default
fixture validation, legacy fixture acceptance, and exact JSON round trips. No
third-party test dependency is required; the lockfile still records the runtime
tool requirement for reproducibility.

## Compatibility decisions

- Protocol version 1 preserves method-level semantics rather than prematurely
  defining native IPC framing. A later native transport may envelope the same
  commands in JSON or attach binary assets.
- The editor continues loading the runtime client as a classic script, so the
  application remains usable when served without a bundler.
- Project synchronization still gives the legacy backend the original object;
  the backend already deep-copies it. The client validates but does not add a
  second expensive clone.
- Empty code still becomes an empty string and omitted start mode remains
  `run`, matching current behavior.
- Existing string errors remain displayed unchanged. Their structured form adds
  protocol version, phase, severity, optional source, and optional line without
  discarding the original message.
- Debug/inspector calls remain optional passthrough operations. They should
  become named protocol commands/events during extraction, not silently become
  mandatory for production native runtimes.
- The manifest is an initial inventory, not a claim that every helper already
  has full behavioral tests. API conformance grows subsystem by subsystem.

## Remaining concerns

- The backend still resides inside `index.html` and can access editor globals.
- Runtime errors are captured after the legacy backend sets them; the browser
  backend does not yet publish events independently.
- Source file identity is not preserved when code files are concatenated.
- The project validator describes structure but explicit schema versions and
  pure migrations are still outstanding.
- The standalone exported-game runtime is still a separate embedded string.
- A real browser smoke suite is still needed once the browser modules are
  extracted and a stable test page exists.

## Stage 3 assignment (next highest priority)

**Single objective:** extract the existing browser runtime implementation from
`index.html` behind `RuntimeClient`, without changing Lua, rendering, input,
audio, project, or editor behavior.

### Required work

1. Move `makeRuntime` and browser-runtime-owned helpers into browser runtime
   modules with an explicit dependency object. Do not move editor tools merely
   because they use Canvas or audio.
2. Replace runtime access to editor globals (`state`, DOM lookup, error setters,
   music preview state, and project helper functions) with supplied backend
   dependencies or emitted protocol events.
3. Promote inspector passthrough calls used by the editor into the protocol
   manifest, classifying optional debug capabilities separately from core
   lifecycle commands.
4. Preserve classic-script/no-bundler startup until a build pipeline is adopted
   deliberately.
5. Add a browser smoke harness that loads the editor, starts the default fixture,
   and verifies that a frame runs without a diagnostic.
6. Identify the shared code needed by standalone HTML export, but do not rewrite
   its renderer in the same stage unless extraction can make it reuse the module
   directly without temporary duplication.

### Acceptance criteria

- `index.html` no longer defines the browser runtime implementation inline.
- The extracted backend receives dependencies explicitly and is created only
  through `RuntimeClient`.
- The current default project and representative legacy fixture still validate,
  load, and round-trip.
- The Node contract suite and browser smoke test pass.
- No C/C++, LuaJIT, renderer replacement, or editor redesign is included.

## Baton for the next response

Read this checkpoint, the Stage 1 audit, `protocol/runtime-v1.json`, and
`src/runtime/runtime-client.js`. Begin at the `makeRuntime` function in
`index.html`; inventory every outer-scope value it reads before moving code.
Build an explicit browser-backend dependency object and migrate the implementation
in small slices while keeping the existing client API stable. Work only on Stage
3 and update the contract/tests whenever an implicit dependency is discovered.

**The project is ready for Stage 3.**
