# TRY-CODE native runtime (migration slice 1)

This directory is the native foundation for replacing Fengari with a shared C#/LuaJIT runtime.
The editor remains HTML/CSS/JavaScript inside WebView2; game Lua now has a native execution path.

```text
index.html (WebView2) -> JSON bridge -> NativeRuntime (C#) -> LuaJIT -> BGRA preview frames
```

The same executable accepts `--player --cartridge game.trycode`, the initial exported-game entry
point. In player mode developer menus and WebView developer tools are disabled. Lua is executed by
`NativeRuntime`, not the HTML wrapper.

## Build

1. Install the .NET 8 SDK on Windows.
2. Build LuaJIT 2.1 x64 and copy `lua51.dll` to
   `TryCode.Native/runtimes/win-x64/native/lua51.dll`.
3. Run `dotnet publish TryCode.Native/TryCode.Native.csproj -c Release -r win-x64 --self-contained true`.

The browser runtime remains as a compatibility fallback during migration. Slice 1 implements
`cls`, `pset`, `rect`, `rectfill`, `btn`, `_init`, `_update`/`_draw`, and `_tick`.

## Next slices

1. Move line/circle/text, camera, clipping, sprites, maps, animation, and palette remapping to C#.
2. Add edge-triggered input, keyboard/gamepad ingestion, audio mixing, and persistent data.
3. Replace base64 frames with WebView2 shared buffers; retain JSON for control traffic.
4. Move inspector/profiler snapshots behind the bridge.
5. Stage the player, LuaJIT, cartridge, and assets into a distributable export folder.
6. Delete Fengari only after conformance cartridges match preview and player behavior.

