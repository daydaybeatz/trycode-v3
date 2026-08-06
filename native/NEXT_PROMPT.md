# Continuation handoff

Copy this into the next request:

> Continue the native C#/LuaJIT rewrite in `/workspace/trycode-v3`. Read `native/README.md` and
> `native/NEXT_PROMPT.md`, inspect the last commit, and implement migration slice 2. Preserve the
> WebView2 message contract. Add C# implementations for line, circ/circfill, camera, clip, palette
> remapping, and `print`; add deterministic framebuffer tests. Keep browser Fengari only as fallback.
> Run all available checks, commit the work, and create the PR.

## Completed in slice 1

- Added a .NET 8 WinForms/WebView2 desktop host.
- Added a promise-based request/reply WebView message bridge.
- Added a LuaJIT 5.1 ABI wrapper and native 60 Hz runtime loop.
- Added a software BGRA framebuffer and the first console functions.
- Routed editor Run/Reset to native when available and painted native frames on `#screen`.
- Added player/cartridge launch mode as the basis of native exports.

## Limitations

- This Linux checkout lacks `dotnet`, WebView2, Windows targeting packs, and `lua51.dll`; compile and
  smoke-test the host on Windows.
- Frame transport is base64 for bring-up and must become a shared-buffer path.
- Assets, sound, complete input, inspector state, API coverage, and export staging remain to migrate.

