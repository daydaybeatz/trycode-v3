# Continuation handoff

Copy this into the next request:

> Continue the native C#/LuaJIT rewrite in `/workspace/trycode-v3`. Read `native/README.md` and
> `native/NEXT_PROMPT.md`, inspect the last commit, and implement migration slice 3. Preserve the
> WebView2 message contract and deterministic `ConsoleRenderer` behavior. Add native sprite/project
> decoding, `spr`, `sspr`, `r_spr`, palette transparency, and framebuffer tests for sprite clipping,
> camera transforms, scaling, and flipping. Keep Fengari only as fallback. Run all available checks,
> commit the work, and create the PR.

## Completed through slice 2

- Added the .NET 8 WinForms/WebView2 host, promise bridge, LuaJIT ABI, and 60 Hz runtime loop.
- Added a clipped BGRA software rasterizer with pixel, Bresenham line, rectangle, and midpoint circle.
- Added native camera state, draw-palette remapping, clipping, and a deterministic 3x5 text renderer.
- Bound `line`, `circ`, `circfill`, `camera`, `clip`, `pal`, and `print` into LuaJIT.
- Corrected `btn` to return a Lua boolean and safely reject out-of-range input indexes.
- Added a dependency-free executable test suite for raster symmetry, clipping, circles, camera,
  palette remapping, and text output.

## Important limitations

- The current environment has no .NET SDK, WebView2 Windows targets, or `lua51.dll`. An attempt to
  fetch the .NET 8 installer was rejected by the environment's network proxy with HTTP 403, so run
  both the build and deterministic test executable on Windows before distributing the player.
- Base64 frame transport is a bring-up path and must be replaced by WebView2 shared buffers.
- Assets, sound, complete input, inspector state, export staging, and much of the API remain to port.

