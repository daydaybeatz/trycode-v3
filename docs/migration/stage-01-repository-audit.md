# Stage 1: repository audit and migration roadmap

**Status:** complete
**Audit date:** 2026-08-07
**Audited revision:** `e6d2928` (`work` branch)
**Scope:** inspection and planning only; production behavior was not changed.

## Executive summary

The repository currently contains one tracked application file, `index.html`.
It is a 13,459-line, approximately 762 KB browser application containing the
entire editor, project store, exporters, compatibility helpers, Lua VM bridge,
and game runtime. There is no native runtime in the audited tree, despite an
earlier native experiment visible in history. There is also no build manifest,
automated test suite, lint configuration, module boundary, or vendored runtime
dependency.

The application is capable and should not be discarded. Its project schema,
Lua vocabulary, editors, examples/documentation, import/export behavior, and
instant browser loop are compatibility assets. The primary architectural issue
is that those assets and their browser implementations share mutable globals in
one script. The safest first implementation step is therefore **not** native
rendering: it is a small, explicit editor/runtime protocol plus characterization
fixtures. That seam lets the current browser runtime remain the first backend
while a native backend is developed underneath it.

## Repository inventory

| Path / facility | Observed state | Consequence |
| --- | --- | --- |
| `index.html` | Only tracked file; inline HTML, CSS, JavaScript, Lua source strings, examples, and exported-runtime templates | Every change has a broad regression radius and source is not reusable by a native host. |
| Git history | Recent commits include deletion of a `native` directory and work on a deterministic console renderer | Do not restore an earlier experiment blindly; recover ideas selectively only after the contract is defined. |
| Build/tooling | No package manifest, build script, lockfile, formatter, linter, or CI configuration | Reproducibility and automated regression detection are absent. |
| Tests | No test files or harness | Existing behavior must be characterized before extraction. |
| External services | Fengari and Google Fonts load from CDNs; JSZip is loaded on demand | Startup/export can fail offline and dependency versions are not pinned locally. |
| Persistent stores | `localStorage`, IndexedDB, File System Access API, downloads, and file pickers | Storage must remain an editor service; native filesystem access should not leak into the UI model. |

## Current architecture

```text
Browser document (`index.html`)
├── Editor presentation
│   ├── top-level navigation and menus
│   ├── code editor
│   ├── sprite/palette editor
│   ├── tile-map/layer editor
│   ├── sound synthesizer and music importer
│   ├── docs/examples/settings/project management
│   └── runtime inspector, variables, profiler, and layout editing
├── Editor application state
│   ├── one mutable `state` object
│   ├── project normalization/default creation
│   ├── undo/redo and render caches
│   └── local persistence/import/export
└── Browser runtime backend (`createRuntime`)
    ├── deep-copied project snapshot
    ├── Fengari Lua 5.3-compatible VM
    ├── JavaScript-to-Lua global registrations
    ├── Canvas 2D renderer and caches
    ├── keyboard/pointer/touch/gamepad input
    ├── Web Audio / HTMLAudioElement playback
    ├── requestAnimationFrame game loop
    └── debugger/inspector/profiler hooks
```

The browser runtime already has an informal facade returned by `createRuntime`:
the editor calls methods such as `syncProject`, `loadEditor`, `rerun`, `reset`,
`startRuntime`, `setActive`, `setPaused`, and inspector operations. This is the
best extraction seam. It is incomplete as a portable protocol because it passes
objects by in-process reference conventions, reports errors by mutating editor
state, and mixes debug/editor-only functions with runtime lifecycle functions.

### Startup and update flow

1. The editor shell builds docs, normalizes a default project, restores directory
   handles, wires DOM events, renders tabs, and starts an editor animation loop.
2. Runtime initialization captures the runtime canvas and creates a separate,
   deep-copied `projectRef`.
3. `runtime.syncProject(...)` transfers the current project snapshot and
   `runtime.loadEditor(...)` supplies concatenated Lua code.
4. Starting/rerunning creates a new Fengari state, opens standard Lua libraries,
   registers JavaScript functions as Lua globals, loads compatibility helpers,
   evaluates project code, and invokes `_init`.
5. A perpetual `requestAnimationFrame` loop polls gamepads and calls `_tick`, or
   `_update` followed by `_draw`, then flushes runtime UI overlays.
6. Editor changes synchronize via direct calls into the runtime facade; errors
   flow back through the shared `setLastRunError` function.

### Project document

The canonical in-memory project is a JSON-shaped object. Its major fields are:

| Field | Purpose | Compatibility notes |
| --- | --- | --- |
| `project` | Tile and map dimensions | Existing numeric defaults and bounds are part of project compatibility. |
| `settings` | Input mode, resolution/display mode, default font, theme, and related options | Split editor-only preferences from runtime settings in a future schema version, not ad hoc. |
| `runtimeLayout` | Inspector-authored overrides | Editor/debug metadata; native runtime may consume it but should not own it. |
| `palette` / `palettePages` | Indexed colors | Palette indices are embedded in sprites and Lua drawing APIs. |
| `spriteFolders[].frames[]` | Pixel matrices, dimensions, names/view metadata | Preserve numeric folder plus letter-frame references such as `0a`. |
| `tileDefs` | Tile source, flags, fill, and animation settings | Numeric/string object keys must round-trip through JSON. |
| `maps[].layers[].data` | Layered tile grids | Currently stored as nested, mutable JavaScript arrays. |
| `sounds` | Synth parameters and wavetable | Web Audio implementation is replaceable; document shape is compatibility surface. |
| `music` | File metadata, data URL/blob identifiers, loop setting | Browser persistence details should be adapted at the storage boundary. |
| `codeFiles` | Ordered Lua files with names, contents, and editor tab theme | Current runtime concatenates files; source identity must be preserved for errors/debugging. |

`ensureProjectData` acts as an implicit schema migrator by repairing old or
missing fields. Saved projects use the `try_code_projects_v20` local-storage key,
with separate backup, directory-handle, music-asset, and runtime save-data
stores. ZIP import/export also serializes subsystem JSON files and a full project
document. This behavior is the de facto file format and needs fixtures before it
is reorganized.

## Major systems and disposition

| System | Present implementation | Keep | Replace / evolve |
| --- | --- | --- | --- |
| HTML editor | DOM views and inline CSS/JS | Product direction, workflows, beginner-friendly tools | Extract into modules and make it a frontend client. Do not redesign during backend migration. |
| Code editor | Custom textarea, highlighting, tabs, search, function help | User behavior and multi-file model | Isolate editor state; later consider a maintained editor component only if it preserves UX. |
| Sprite/palette tools | Canvas editor, pixel arrays, animation, onion skin, PNG import | Tools, schema, references, undo semantics | Modularize; optimize large assets after schema tests exist. |
| Map/tile tools | Canvas editor, layers, animation, selection, history | Authoring workflow and map semantics | Modularize; native runtime gets a packed internal representation through an adapter. |
| SFX/music tools | Web Audio synth plus browser blob store | Authoring UI and asset metadata | Native mixer/decoder replaces playback; browser implementation remains development backend. |
| Project persistence | Local storage, IndexedDB, File System Access, JSON/ZIP/HTML exports | Import compatibility, autosave intent, portable project document | Move behind a storage service; add explicit schema/version migration and validation. |
| Lua language surface | Fengari globals plus `LUA_RUNTIME_HELPERS` | Names, argument behavior, callbacks, helper philosophy | Generate/register against a shared API specification; LuaJIT implementation becomes authoritative native backend. |
| Rendering | Canvas 2D immediate-mode functions and sprite/tile caches | Visible semantics and palette behavior | Native GPU-capable renderer; retain Canvas renderer as browser adapter/reference oracle. |
| Input | DOM events, virtual controls, keyboard, mouse, Gamepad API | Logical button numbering/names and edge-trigger semantics | Platform input backends normalized into one runtime input snapshot. |
| Audio | Web Audio and `HTMLAudioElement` | Lua `sfx`/`music` behavior where practical | Native low-latency device/mixer and asset lifecycle. |
| Collision | `fget`, `solid`/`wall`, tile lookup and Lua helpers `col`/`col2` | Existing simple helpers for beginners | Add native collision broad/narrow phases later behind compatible entry points. |
| Runtime UI/dialogs | Lua helpers and Canvas/DOM dialog state | Public APIs and defaults | Separate runtime UI commands from drawing; native implementation can render the same command model. |
| Inspector/profiler | Lua debug hooks, source rewriting, overlay manipulation | High-value developer experience | Keep editor client; replace transport and VM hooks per backend. Debug protocol must be optional. |
| Exported web game | Generates a second embedded/minified runtime string | Standalone browser export capability | Eliminate duplicated runtime implementation; build exports from the browser adapter modules. |
| Docs/examples | Embedded catalogs and example projects | Compatibility corpus and beginner onboarding | Extract as data/fixtures and execute in conformance tests. |

No distinct particle, ECS, general physics, or networking subsystem was found.
Those are future capabilities rather than code ready for migration. They should
not be designed until the runtime contract, core loop, rendering, input, audio,
filesystem, and collision semantics are stable.

## Lua compatibility surface

The native bridge must begin with a catalog of the currently registered API,
including:

- lifecycle: `_init`, `_tick`, or `_update` plus `_draw`;
- graphics: `cls`, `camera`, `zoom`, `clip`, `color`, `pal`, `pset`, `pget`,
  `line`, `rect`, `rectfill`, `circ`, `circfill`, `print`, `print_`,
  `default_font`, `spr`, `sspr`, `r_spr`, and `animate`;
- maps/collision: `mget`, `mset`, `fget`, `map`, `pmap`, `solid`, and `wall`;
- input: `btn`, `btnp`, `mouse`, `key`, `keyp`, `joyx`, `joyy`, and helper
  `joystick_axis`;
- audio: `sfx` and `music`;
- persistence/dialog/UI: `save_data`, `load_data`, `message_box`,
  `confirm_box`, `entry_box`, `keyboard_box`, `default_box`, `ui_box`, and Lua
  helper widgets;
- utility/compatibility helpers: `clock`, `abs`, `flr`, `upper`, collection,
  trigonometry, string, layout, and UI helpers supplied by
  `LUA_RUNTIME_HELPERS`.

LuaJIT is Lua 5.1-based while Fengari implements Lua 5.3 semantics. Code and
helpers must therefore be tested for differences in numeric behavior, integer
APIs, standard libraries, iteration, varargs, bytecode assumptions, and debug
metadata. The migration should promise source/API compatibility, not VM identity.

## Dependencies and platform coupling

### Runtime dependencies

- **Fengari Web:** asynchronously loaded from unpkg without a pinned version in
  the URL. It provides the browser Lua VM and JS/Lua interop.
- **Canvas 2D:** all editor canvases and runtime rendering.
- **Web Audio / HTML audio:** synthesized SFX and decoded/imported music.
- **Browser input APIs:** pointer, touch, keyboard, fullscreen, and Gamepad API.
- **Browser scheduling:** `requestAnimationFrame`, timers, and `performance.now`.

### Editor/storage dependencies

- `localStorage` for named projects, backups, preferences, and Lua save data;
- IndexedDB for music blobs and persisted directory handles;
- File System Access API where supported, with download/file-input fallbacks;
- JSZip, injected on demand, for project archives;
- Google Fonts for selectable runtime text faces.

These are valid browser-adapter dependencies, but none should appear in the
portable engine core or in the editor/runtime protocol.

## Technical debt and risk register

| Priority | Risk | Evidence / impact | Mitigation |
| --- | --- | --- | --- |
| Critical | No enforceable boundary | Editor and runtime share globals, DOM lookup, audio functions, error setters, and project assumptions. | Define a serializable protocol and adapt the existing facade first. |
| Critical | No regression safety net | No tests or CI; many APIs have overloaded arguments and implicit defaults. | Build project/API golden fixtures and browser smoke tests before extraction. |
| Critical | Duplicate browser runtimes | Standalone HTML export assembles a second runtime as large strings, which has already diverged from the editor runtime. | Make both editor preview and export consume one browser adapter. |
| High | Unversioned project schema | Normalization mutates whatever object it receives; persistence key version is not a schema contract. | Add `schemaVersion`, pure migrations, validation, and round-trip tests. |
| High | Unpinned network dependencies | Offline startup can lose Lua; runtime version can change unexpectedly. | Pin and vendor/build dependencies with licenses and integrity metadata. |
| High | Monolithic mutable state | Broad `state`, caches, histories, and closure variables make lifecycle and ownership unclear. | Extract by ownership boundary, not arbitrary file-size splitting. |
| High | Lua VM semantic mismatch | Fengari 5.3 and LuaJIT 5.1 differ. | Establish a cross-VM conformance suite using real examples. |
| High | Frame-rate-dependent update | One Lua update occurs per animation frame; no explicit timestep/fixed update policy. | Specify clock/update semantics before the native loop is finalized. |
| Medium | Expensive copies/representations | JSON deep clones and nested pixel/map arrays will scale poorly. | Preserve external JSON; compile to packed native runtime assets on load. |
| Medium | Error/source ambiguity | Multiple code files are concatenated and error navigation extracts a line number. | Protocol carries source file IDs and structured diagnostics. |
| Medium | Audio ownership is mixed | Editor preview and runtime playback share browser facilities and suppression state. | Separate editor preview service from runtime audio commands. |
| Medium | Capability fallbacks are implicit | Filesystem/storage behavior varies by browser and permission. | Add a capability handshake and explicit degraded modes. |
| Medium | Security boundary absent | Lua standard libraries are opened wholesale and imported content executes in-page. | Define native sandbox policy, permitted libraries, quotas, and project trust model. |
| Low | Naming/version residue | Page title and storage keys contain legacy versions. | Retain compatibility aliases; clean presentation only after migrations exist. |

## Target architecture and permanent seams

```text
HTML/CSS editor frontend
        │
        │ RuntimeClient (commands, events, capabilities; serializable payloads)
        ▼
Transport adapter
  ├── InProcessBrowserTransport ── BrowserRuntimeAdapter (Fengari + Canvas/WebAudio)
  └── NativeTransport ──────────── C/C++ host
                                      ├── versioned project loader/compiler
                                      ├── LuaJIT bridge / compatibility module
                                      ├── renderer
                                      ├── input normalization
                                      ├── audio mixer
                                      ├── filesystem/save service
                                      └── collision and later engine systems
```

The protocol should describe **intent**, not native implementation details. For
example, `loadProject(snapshot, sources)` and `setRunning(true)` are portable;
passing a canvas context or Lua state pointer is not. High-volume runtime assets
may later use binary attachments, but the control envelope remains versioned and
serializable.

## Migration roadmap based on repository dependencies

Each stage is a mergeable checkpoint. A stage may be split further if needed;
unrelated stages should not be combined.

1. **Repository audit and roadmap (this stage).** Record systems, compatibility
   surfaces, debt, dependency order, and the baton.
2. **Editor/runtime contract and characterization baseline.** Add a protocol
   specification, project fixtures, Lua API manifest, lifecycle/diagnostic
   events, and tests. Wrap the current `createRuntime` facade without changing
   behavior.
3. **Separate browser editor from browser runtime.** Extract source modules by
   ownership, replace shared-global callbacks with the Stage 2 client, and make
   standalone web export reuse the browser runtime adapter.
4. **Native foundation.** Introduce a small C/C++ build (CMake), platform host,
   logging, clock, lifecycle, protocol transport, headless test executable, and
   dependency policy. It initially need only handshake and load a fixture.
5. **LuaJIT scripting bridge.** Implement project source loading and the API
   manifest in vertical slices. Run examples against both VMs and document
   deliberate differences.
6. **Rendering.** Implement palette/primitives first, then sprites/animation,
   tile maps, text/fonts, camera/clip/zoom, and runtime UI. Use golden images or
   deterministic command traces for compatibility.
7. **Input.** Normalize keyboard, pointer, controller, and virtual controls;
   preserve `btn`/`btnp` indices and edge behavior.
8. **Audio.** Add native SFX synthesis, music decoding/streaming, mixer ownership,
   looping, pause/resume, and editor-preview separation.
9. **Filesystem and assets.** Add native project loading, save-data namespaces,
   asset paths/blobs, atomic saves, and browser/native capability adapters.
10. **Collision.** Port tile flags and `solid`/`wall`, then add scalable collision
    under compatible helpers.
11. **Particles, physics, and ECS/update loop.** Add only after core services have
    stable ownership. Define a fixed/variable step policy and expose beginner
    APIs as compatibility modules.
12. **Runtime UI and debugging completion.** Finish native dialogs/widgets,
    inspector, variables, profiler, source mapping, and optional debug transport.
13. **Browser build convergence.** Decide whether Fengari remains the dev VM or a
    WASM Lua core is preferable; browser performance may differ but protocol and
    project semantics remain shared.
14. **Packaging, optimization, documentation, cleanup, final compatibility.**
    Package desktop targets, profile real projects, migrate docs/examples, remove
    dead compatibility internals only after deprecation, and execute the full
    cross-backend suite.

### Why this differs slightly from a subsystem-first rewrite

The runtime facade and project schema are dependencies of every native
subsystem. Moving rendering or Lua first without freezing those boundaries would
force the editor to target a temporary native API and would duplicate integration
work. Stages 2 and 3 create permanent architecture; Stage 4 then starts native
work against it.

## Stage 2 assignment (next highest priority)

**Single objective:** define and introduce the versioned editor/runtime contract
around the existing browser backend, with characterization tests, without
changing visible editor/runtime behavior.

### Required work

1. Create a machine-readable manifest for protocol version, lifecycle commands,
   runtime events, capabilities, and the existing public Lua API.
2. Capture at least a default-project fixture and one representative legacy
   project fixture; test normalization and JSON round trips without browser
   persistence details.
3. Define structured diagnostics containing phase, message, source file, and line
   while adapting current string errors losslessly.
4. Implement an editor-side `RuntimeClient` and an in-process browser adapter
   that delegates to `createRuntime`.
5. Route only the existing runtime lifecycle/synchronization calls through that
   client. Do not extract rendering, input, audio, or Lua internals yet.
6. Add the smallest reproducible test/tooling setup needed for protocol and
   fixture validation, pinning versions in a lockfile.
7. Document compatibility decisions and update this checkpoint index.

### Acceptance criteria

- The editor still opens and runs its default project in a browser.
- Current run/rerun/reset, pause, project sync, errors, and inspector entry points
  work through one runtime-client boundary.
- Protocol payloads do not contain DOM, Canvas, Web Audio, Fengari, or native
  pointer objects.
- Fixtures validate deterministically in automation.
- No native renderer or broad UI refactor is introduced in Stage 2.

## Remaining work

All implementation stages 2–14 remain. In particular, no source modularization,
native code, LuaJIT integration, runtime subsystem replacement, packaging, or
compatibility testing was performed during this audit.

## Baton for the next response

Start by reading this file and `docs/migration/README.md`, then inspect the
runtime creation/return boundary and its editor call sites in `index.html`.
Implement only the Stage 2 objective above. Treat the browser runtime as a legacy
backend to be adapted, not rewritten. Preserve the current project JSON shape
and Lua API while building fixtures and a versioned, transport-neutral facade.

**The project is ready for Stage 2.**
