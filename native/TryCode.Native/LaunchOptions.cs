namespace TryCode.Native;

internal sealed record LaunchOptions(string? CartridgePath, bool ExportMode)
{
    public static LaunchOptions Parse(string[] args)
    {
        string? cartridge = null;
        var exportMode = false;
        for (var i = 0; i < args.Length; i++)
        {
            if (args[i] == "--cartridge" && i + 1 < args.Length) cartridge = Path.GetFullPath(args[++i]);
            else if (args[i] == "--player") exportMode = true;
        }
        return new(cartridge, exportMode || cartridge is not null);
    }
}
