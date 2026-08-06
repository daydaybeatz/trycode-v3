namespace TryCode.Native;

/// <summary>TRY-CODE drawing state shared by preview and exported-player execution.</summary>
internal sealed class ConsoleRenderer
{
    private static readonly IReadOnlyDictionary<char, string[]> Glyphs = BuildGlyphs();
    private readonly FrameBuffer _frame;
    private readonly uint[] _palette;
    private readonly int[] _drawPalette;

    public int CameraX { get; private set; }
    public int CameraY { get; private set; }

    public ConsoleRenderer(FrameBuffer frame, uint[] palette)
    {
        _frame = frame;
        _palette = palette;
        _drawPalette = Enumerable.Range(0, palette.Length).ToArray();
    }

    public void Camera(int x = 0, int y = 0) { CameraX = x; CameraY = y; }
    public void Clip() => _frame.ResetClip();
    public void Clip(int x, int y, int width, int height) => _frame.SetClip(x, y, width, height);
    public void ResetPalette() { for (var i = 0; i < _drawPalette.Length; i++) _drawPalette[i] = i; }
    public void Remap(int source, int destination)
    {
        if ((uint)source < _drawPalette.Length) _drawPalette[source] = Math.Clamp(destination, 0, _palette.Length - 1);
    }

    public void Clear(int color = 0) => _frame.Clear(Color(color, remap: false));
    public void Pixel(int x, int y, int color) => _frame.Pixel(X(x), Y(y), Color(color));
    public void Line(int x0, int y0, int x1, int y1, int color) => _frame.Line(X(x0), Y(y0), X(x1), Y(y1), Color(color));
    public void Rectangle(int x0, int y0, int x1, int y1, int color, bool fill) => _frame.Rectangle(X(x0), Y(y0), X(x1), Y(y1), Color(color), fill);
    public void Circle(int x, int y, int radius, int color, bool fill) => _frame.Circle(X(x), Y(y), radius, Color(color), fill);

    public int Print(string text, int x, int y, int color)
    {
        var startX = x;
        foreach (var raw in text)
        {
            if (raw == '\n') { x = startX; y += 6; continue; }
            var character = char.ToUpperInvariant(raw);
            var glyph = Glyphs.TryGetValue(character, out var found) ? found : Glyphs['?'];
            for (var row = 0; row < glyph.Length; row++)
                for (var column = 0; column < glyph[row].Length; column++)
                    if (glyph[row][column] == '#') Pixel(x + column, y + row, color);
            x += 4;
        }
        return x;
    }

    private int X(int value) => value - CameraX;
    private int Y(int value) => value - CameraY;
    private uint Color(int index, bool remap = true)
    {
        index = Math.Clamp(index, 0, _palette.Length - 1);
        return _palette[remap ? _drawPalette[index] : index];
    }

    private static IReadOnlyDictionary<char, string[]> BuildGlyphs()
    {
        const string definitions = """
A:###/# #/###/# #/# #;B:## /# #/## /# #/## ;C:###/#  /#  /#  /###;D:## /# #/# #/# #/## ;E:###/#  /## /#  /###;F:###/#  /## /#  /#  ;G:###/#  /# #/# #/###;H:# #/# #/###/# #/# #;I:###/ # / # / # /###;J:  #/  #/  #/# #/###;K:# #/# #/## /# #/# #;L:#  /#  /#  /#  /###;M:# #/###/###/# #/# #;N:# #/###/###/###/# #;O:###/# #/# #/# #/###;P:###/# #/###/#  /#  ;Q:###/# #/# #/###/  #;R:###/# #/## /# #/# #;S:###/#  /###/  #/###;T:###/ # / # / # / # ;U:# #/# #/# #/# #/###;V:# #/# #/# #/# #/ # ;W:# #/# #/###/###/# #;X:# #/# #/ # /# #/# #;Y:# #/# #/ # / # / # ;Z:###/  #/ # /#  /###
0:###/# #/# #/# #/###;1: # /## / # / # /###;2:###/  #/###/#  /###;3:###/  #/ ##/  #/###;4:# #/# #/###/  #/  #;5:###/#  /###/  #/###;6:###/#  /###/# #/###;7:###/  #/ # / # / # ;8:###/# #/###/# #/###;9:###/# #/###/  #/###
.:   /   /   /   / # ;,:   /   /   / # /#  ;!: # / # / # /   / # ;?:###/  #/ ##/   / # ;-:   /   /###/   /   ;+:   / # /###/ # /   ;/:  #/  #/ # /#  /#  ;::   / # /   / # /   ;(:  #/ # / # / # /  #;):#  / # / # / # /#  
""";
        var result = new Dictionary<char, string[]>();
        foreach (var entry in definitions.Split([';', '\n'], StringSplitOptions.RemoveEmptyEntries))
        {
            const int separator = 1;
            result[entry[0]] = entry[(separator + 1)..].Split('/').Select(row => row.PadRight(3)[..3]).ToArray();
        }
        result[' '] = ["   ", "   ", "   ", "   ", "   "];
        result['?'] = ["###", "  #", " ##", "   ", " # "];
        return result;
    }
}
