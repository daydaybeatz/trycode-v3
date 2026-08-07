# Stage 3: browser runtime extraction

**Status:** complete
**Checkpoint date:** 2026-08-07
**Scope:** move the existing browser backend out of the editor monolith without
changing its Lua, graphics, input, audio, project, or editor behavior.

## Why this changed

`makeRuntime` was a roughly 142 KB closure inside `index.html`. Although Stage 2
placed a `RuntimeClient` in front of it, the implementation could still read
editor variables lexically. That made the source impossible to reuse, audit, or
replace independently and concealed the actual integration surface a native
backend must satisfy.

## What replaced it

The implementation now lives in `src/runtime/browser-runtime.js` and registers a
classic-script `TryCodeRuntime.createBrowserRuntime` factory. The editor creates
a named dependency object and passes it to this factory; the returned legacy
backend is still wrapped immediately by `RuntimeClient`.

The dependency object makes these ownership crossings visible:

- editor state and DOM lookup;
- project defaults/normalization and concatenated Lua source access;
- source search, replacement, and navigation used by the inspector;
- editor SFX/music playback coordination;
- runtime layout, variables-panel, error, and toast callbacks;
- shared parsing, color, canvas, and map-animation helpers; and
- the legacy Lua compatibility helper source.

The browser factory validates every required dependency before accessing the DOM.
A static `no-undef` audit confirms the extracted module has no undeclared
TRY-CODE application globals; only standard browser platform globals remain.
This is an explicit transitional interface, not the future native protocol.
Stage 4 should implement only the stable Runtime Protocol, not reproduce this
editor-specific dependency object.

## Protocol evolution

The v1 manifest now names optional inspector, profiler, variable, and layout
commands and associates them with debug capabilities. This replaces the earlier
state where those methods existed only as undocumented client passthroughs. They
remain optional so production or headless native runtimes can omit debugging
without failing the core lifecycle handshake.

## Compatibility and validation

- The extracted function body is preserved rather than reformatted or redesigned,
  minimizing behavioral drift during the move.
- It remains a synchronous classic script and therefore requires no bundler.
- Runtime-variable refresh timestamps use a getter/setter dependency because the
  editor reassigns the timestamp; passing its primitive value would have produced
  a stale snapshot.
- Mutable project, state, and music-suppression objects retain their existing
  reference behavior.
- `index.html` still owns editor boot and creates the dependency object only after
  all editor declarations have initialized.
- The contract checker now fails if `makeRuntime` returns to the inline editor or
  if the extracted browser module is no longer loaded.
- VM-based tests verify that the module registers without editor globals and
  reports missing dependencies before it touches browser APIs.

## Remaining concerns

- The extracted file intentionally contains the entire legacy browser backend;
  its internal rendering, input, audio, Lua, inspector, and loop concerns remain
  tightly coupled to one another.
- The dependency object is broad because inspector source editing and browser
  audio were historically shared with the editor. These crossings should shrink
  as protocol events and subsystem adapters replace them.
- Browser platform facilities (`document`, Canvas, Web Audio, Gamepad,
  `localStorage`, animation frames) correctly remain browser-backend dependencies,
  but are not yet grouped behind platform services.
- The standalone exported-game generator still carries a separate embedded
  runtime and cannot yet import the extracted classic script into a single-file
  export.
- Full browser frame automation remains outstanding because the current test
  environment provides no Chromium/Chrome executable. Syntax, HTTP asset,
  registration, dependency, protocol, and project checks are automated.
- Explicit project schema versions, source maps for concatenated Lua files, and
  independent backend diagnostic events remain future work.

## Stage 4 assignment (next highest priority)

**Single objective:** create the smallest permanent native C or C++ host that
builds cross-platform, implements the Runtime Protocol v1 handshake/lifecycle
shell, and loads a project fixture without yet implementing LuaJIT or graphics.

### Required work

1. Add a CMake-based native tree with clear `core`, `platform`, `protocol`, and
   test ownership. Prefer C++ only where it materially improves ownership and
   portability; document the language/version decision.
2. Implement protocol version/capability negotiation and structured diagnostics.
   The first backend may advertise no optional graphics, audio, or debug
   capabilities.
3. Parse or otherwise validate the default project fixture through a versioned
   project-loader boundary. Avoid coupling native code to editor storage APIs.
4. Implement deterministic lifecycle state transitions for sync, load, start,
   active, paused, reset, and shutdown in a headless executable.
5. Add native unit/integration tests and wire them into the repository's single
   check command when the required compiler and CMake are available.
6. Document dependency policy, supported initial platforms, build commands, and
   all deliberately unimplemented protocol behavior.

### Acceptance criteria

- A clean configure/build/test succeeds with a supported compiler.
- The native executable reports protocol version and capabilities, accepts the
  default fixture, and produces structured errors for invalid inputs.
- Lifecycle tests are deterministic and require no window, audio device, or Lua
  runtime.
- The browser editor and all existing Node checks remain unchanged and passing.
- No LuaJIT, renderer, input, audio, or packaging implementation is started.

## Baton for the next response

Read this checkpoint, `protocol/runtime-v1.json`, the project fixtures, and
`src/project/project-document.js`. Inspect available compilers and CMake before
selecting the native language baseline. Implement the headless protocol/project
shell only. Treat `createBrowserRuntimeDependencies` as evidence of legacy
coupling, not as an interface for native code. Update the migration index and add
the Stage 4 checkpoint with exact native build/test commands.

**The project is ready for Stage 4.**
