using System.Runtime.InteropServices;

namespace TryCode.Native;

internal static partial class LuaJit
{
    internal const int Ok = 0;
    internal const int GlobalsIndex = -10002;
    internal delegate int CFunction(nint state);

    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern nint luaL_newstate();
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void luaL_openlibs(nint state);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern int luaL_loadstring(nint state, [MarshalAs(UnmanagedType.LPStr)] string source);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern int lua_pcall(nint state, int arguments, int results, int errorFunction);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_close(nint state);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_getfield(nint state, int index, [MarshalAs(UnmanagedType.LPStr)] string key);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_setfield(nint state, int index, [MarshalAs(UnmanagedType.LPStr)] string key);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_pushcclosure(nint state, CFunction function, int upvalues);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_pushnumber(nint state, double value);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_pushboolean(nint state, int value);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern double lua_tonumber(nint state, int index);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern int lua_toboolean(nint state, int index);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern nint lua_tolstring(nint state, int index, out nuint length);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern void lua_settop(nint state, int index);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern int lua_type(nint state, int index);
    [DllImport("lua51", CallingConvention = CallingConvention.Cdecl)] internal static extern int lua_gettop(nint state);

    internal static void Pop(nint state, int count = 1) => lua_settop(state, -count - 1);

    internal static string Error(nint state)
    {
        var pointer = lua_tolstring(state, -1, out var length);
        return pointer == nint.Zero ? "Unknown LuaJIT error." : Marshal.PtrToStringUTF8(pointer, checked((int)length)) ?? "Unknown LuaJIT error.";
    }
}
