using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TryCode.Native;

internal sealed class MainWindow : Form
{
    private readonly LaunchOptions _options;
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };
    private readonly NativeRuntime _runtime = new();
    private readonly JsonSerializerOptions _json = new(JsonSerializerDefaults.Web);

    public MainWindow(LaunchOptions options)
    {
        _options = options;
        Text = options.ExportMode ? "TRY-CODE Player" : "TRY-CODE";
        Width = 1280;
        Height = 800;
        MinimumSize = new(640, 400);
        Controls.Add(_web);
        Shown += async (_, _) => await StartAsync();
        FormClosed += (_, _) => _runtime.Dispose();
    }

    private async Task StartAsync()
    {
        await _web.EnsureCoreWebView2Async();
        var core = _web.CoreWebView2;
        core.Settings.AreDevToolsEnabled = !_options.ExportMode;
        core.Settings.AreDefaultContextMenusEnabled = !_options.ExportMode;
        core.WebMessageReceived += OnWebMessage;
        _runtime.FrameReady += frame => BeginInvoke((Action)(() => Post("runtime.frame", frame)));
        _runtime.Faulted += error => BeginInvoke((Action)(() => Post("runtime.error", null, error)));

        var root = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        core.SetVirtualHostNameToFolderMapping("try-code.local", root, CoreWebView2HostResourceAccessKind.DenyCors);
        await core.AddScriptToExecuteOnDocumentCreatedAsync(NativeBootstrap.Script);
        core.Navigate("https://try-code.local/index.html");

        if (_options.CartridgePath is not null)
        {
            var cartridge = await File.ReadAllTextAsync(_options.CartridgePath);
            _runtime.LoadCartridge(cartridge);
            _runtime.Start();
        }
    }

    private void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        BridgeMessage? message = null;
        try
        {
            message = JsonSerializer.Deserialize<BridgeMessage>(e.WebMessageAsJson, _json)
                ?? throw new InvalidDataException("Empty bridge message.");
            var result = Dispatch(message);
            Post("reply", result, id: message.Id);
        }
        catch (Exception ex)
        {
            Post("reply", null, ex.Message, message?.Id);
        }
    }

    private object? Dispatch(BridgeMessage message)
    {
        switch (message.Action)
        {
            case "host.ready": return new { native = true, engine = "LuaJIT", protocol = 1 };
            case "runtime.load":
                _runtime.LoadCartridge(message.Payload.GetRawText());
                return new { loaded = true };
            case "runtime.run": _runtime.Start(); return new { running = true };
            case "runtime.pause": _runtime.Pause(); return new { running = false };
            case "runtime.stop": _runtime.Stop(); return new { running = false };
            case "input.state": _runtime.SetInput(message.Payload); return null;
            case "dialog.openFile": return OpenFile();
            case "dialog.saveFile": return SaveFile(message.Payload);
            default: throw new InvalidOperationException($"Unknown native action '{message.Action}'.");
        }
    }

    private object? OpenFile()
    {
        using var dialog = new OpenFileDialog { Filter = "TRY-CODE projects (*.json;*.trycode)|*.json;*.trycode|All files (*.*)|*.*" };
        return dialog.ShowDialog(this) == DialogResult.OK
            ? new { path = dialog.FileName, contents = File.ReadAllText(dialog.FileName) }
            : null;
    }

    private object? SaveFile(JsonElement payload)
    {
        using var dialog = new SaveFileDialog {
            Filter = "TRY-CODE project (*.trycode)|*.trycode|JSON (*.json)|*.json",
            FileName = payload.TryGetProperty("name", out var name) ? name.GetString() : "game.trycode"
        };
        if (dialog.ShowDialog(this) != DialogResult.OK) return null;
        File.WriteAllText(dialog.FileName, payload.GetProperty("contents").GetString() ?? "");
        return new { path = dialog.FileName };
    }

    private void Post(string type, object? payload, string? error = null, string? id = null) =>
        _web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new BridgeReply(id, type, payload, error), _json));
}
