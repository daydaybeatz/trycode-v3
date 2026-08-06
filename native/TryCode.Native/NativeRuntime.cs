using System.Diagnostics;
using System.Text.Json;

namespace TryCode.Native;

internal sealed class NativeRuntime : IDisposable
{
    private static readonly uint[] DefaultPalette = [
        0xff000000, 0xff1d2b53, 0xff7e2553, 0xff008751,
        0xffab5236, 0xff5f574f, 0xffc2c3c7, 0xfffff1e8,
        0xffff004d, 0xffffa300, 0xffffec27, 0xff00e436,
        0xff29adff, 0xff83769c, 0xffff77a8, 0xffffccaa
    ];

    private readonly object _gate = new();
    private readonly CancellationTokenSource _shutdown = new();
    private readonly Dictionary<string, LuaJit.CFunction> _bindings = [];
    private readonly bool[] _buttons = new bool[16];
    private FrameBuffer _frame = new(480, 270);
    private uint[] _palette = DefaultPalette;
    private ConsoleRenderer _renderer;
    private nint _lua;
    private string _source = "";
    private Task? _loop;
    private bool _running;
    private long _frameNumber;

    public event Action<object>? FrameReady;
    public event Action<string>? Faulted;

    public NativeRuntime() => _renderer = new(_frame, _palette);

    public void LoadCartridge(string json)
    {
        using var document = JsonDocument.Parse(json);
        var root = document.RootElement;
        var source = ReadSource(root);
        var (width, height) = ReadResolution(root);
        var palette = ReadPalette(root);
        lock (_gate)
        {
            _running = false;
            _source = source;
            _frame = new(width, height);
            _palette = palette;
            _renderer = new(_frame, _palette);
            BuildVm();
        }
    }

    public void Start()
    {
        lock (_gate) _running = true;
        _loop ??= Task.Run(RunLoop);
    }

    public void Pause() { lock (_gate) _running = false; }
    public void Stop() { lock (_gate) { _running = false; BuildVm(); } }

    public void SetInput(JsonElement payload)
    {
        if (!payload.TryGetProperty("buttons", out var buttons) || buttons.ValueKind != JsonValueKind.Array) return;
        lock (_gate)
        {
            Array.Clear(_buttons);
            foreach (var item in buttons.EnumerateArray())
            {
                var index = item.GetInt32();
                if ((uint)index < _buttons.Length) _buttons[index] = true;
            }
        }
    }

    private async Task RunLoop()
    {
        var timer = new PeriodicTimer(TimeSpan.FromSeconds(1d / 60d));
        try
        {
            while (await timer.WaitForNextTickAsync(_shutdown.Token))
            {
                object? output = null;
                lock (_gate)
                {
                    if (!_running || _lua == nint.Zero) continue;
                    var started = Stopwatch.GetTimestamp();
                    Call(HasFunction("_tick") ? "_tick" : "_update");
                    if (!HasFunction("_tick")) Call("_draw");
                    output = new {
                        width = _frame.Width, height = _frame.Height,
                        format = "bgra8", pixels = _frame.ToBase64(),
                        frame = ++_frameNumber,
                        elapsedMs = Stopwatch.GetElapsedTime(started).TotalMilliseconds
                    };
                }
                FrameReady?.Invoke(output);
            }
        }
        catch (OperationCanceledException) { }
        catch (Exception ex) { Faulted?.Invoke(ex.Message); }
    }

    private void BuildVm()
    {
        if (_lua != nint.Zero) LuaJit.lua_close(_lua);
        _lua = LuaJit.luaL_newstate();
        if (_lua == nint.Zero) throw new InvalidOperationException("LuaJIT could not create a state.");
        LuaJit.luaL_openlibs(_lua);
        Bind("cls", L => { _renderer.Clear(IntArg(L, 1)); return 0; });
        Bind("pset", L => { _renderer.Pixel(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3)); return 0; });
        Bind("line", L => { _renderer.Line(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4), IntArg(L, 5)); return 0; });
        Bind("rect", L => { _renderer.Rectangle(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4), IntArg(L, 5), false); return 0; });
        Bind("rectfill", L => { _renderer.Rectangle(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4), IntArg(L, 5), true); return 0; });
        Bind("circ", L => { _renderer.Circle(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4), false); return 0; });
        Bind("circfill", L => { _renderer.Circle(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4), true); return 0; });
        Bind("camera", L => { _renderer.Camera(IntArg(L, 1), IntArg(L, 2)); return 0; });
        Bind("clip", L => { if (LuaJit.lua_gettop(L) == 0) _renderer.Clip(); else _renderer.Clip(IntArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4)); return 0; });
        Bind("pal", L => { if (LuaJit.lua_gettop(L) == 0) _renderer.ResetPalette(); else _renderer.Remap(IntArg(L, 1), IntArg(L, 2)); return 0; });
        Bind("print", L => { var next = _renderer.Print(StringArg(L, 1), IntArg(L, 2), IntArg(L, 3), IntArg(L, 4)); LuaJit.lua_pushnumber(L, next); return 1; });
        Bind("btn", L => { var index = IntArg(L, 1); LuaJit.lua_pushboolean(L, (uint)index < _buttons.Length && _buttons[index] ? 1 : 0); return 1; });
        Check(LuaJit.luaL_loadstring(_lua, _source));
        Check(LuaJit.lua_pcall(_lua, 0, 0, 0));
        Call("_init");
    }

    private void Bind(string name, LuaJit.CFunction callback)
    {
        _bindings[name] = callback;
        LuaJit.lua_pushcclosure(_lua, callback, 0);
        LuaJit.lua_setfield(_lua, LuaJit.GlobalsIndex, name);
    }

    private bool HasFunction(string name)
    {
        LuaJit.lua_getfield(_lua, LuaJit.GlobalsIndex, name);
        var result = LuaJit.lua_type(_lua, -1) == 6;
        LuaJit.Pop(_lua);
        return result;
    }

    private void Call(string name)
    {
        LuaJit.lua_getfield(_lua, LuaJit.GlobalsIndex, name);
        if (LuaJit.lua_type(_lua, -1) != 6) { LuaJit.Pop(_lua); return; }
        Check(LuaJit.lua_pcall(_lua, 0, 0, 0));
    }

    private void Check(int status)
    {
        if (status == LuaJit.Ok) return;
        var error = LuaJit.Error(_lua);
        LuaJit.Pop(_lua);
        throw new InvalidOperationException(error);
    }

    private static double Arg(nint state, int index, double fallback = 0) => LuaJit.lua_type(state, index) == 3 ? LuaJit.lua_tonumber(state, index) : fallback;
    private static int IntArg(nint state, int index) => (int)Math.Round(Arg(state, index));
    private static string StringArg(nint state, int index)
    {
        var pointer = LuaJit.lua_tolstring(state, index, out var length);
        return pointer == nint.Zero ? "" : System.Runtime.InteropServices.Marshal.PtrToStringUTF8(pointer, checked((int)length)) ?? "";
    }

    private static string ReadSource(JsonElement root)
    {
        if (root.TryGetProperty("code", out var code) && code.ValueKind == JsonValueKind.String) return code.GetString() ?? "";
        if (root.TryGetProperty("lua", out var lua) && lua.ValueKind == JsonValueKind.String) return lua.GetString() ?? "";
        throw new InvalidDataException("Cartridge has no 'code' or 'lua' source string.");
    }

    private static (int Width, int Height) ReadResolution(JsonElement root)
    {
        if (root.TryGetProperty("settings", out var settings) && settings.TryGetProperty("displayMode", out var mode))
            return mode.GetString() switch { "hd_2x" => (960, 540), "hd_3x" => (1440, 810), "hd_4x" => (1920, 1080), "mobile_fullscreen" => (270, 480), _ => (480, 270) };
        return (480, 270);
    }

    private static uint[] ReadPalette(JsonElement root)
    {
        if (!root.TryGetProperty("palette", out var colors) || colors.ValueKind != JsonValueKind.Array) return DefaultPalette;
        var result = colors.EnumerateArray().Select(color => ParseColor(color.GetString())).ToArray();
        return result.Length == 0 ? DefaultPalette : result;
    }

    private static uint ParseColor(string? value)
    {
        if (value is null || !uint.TryParse(value.TrimStart('#'), System.Globalization.NumberStyles.HexNumber, null, out var rgb)) return 0xff000000;
        return 0xff000000 | rgb;
    }

    public void Dispose()
    {
        _shutdown.Cancel();
        _loop?.Wait(TimeSpan.FromSeconds(1));
        lock (_gate) if (_lua != nint.Zero) { LuaJit.lua_close(_lua); _lua = nint.Zero; }
        _shutdown.Dispose();
    }
}
