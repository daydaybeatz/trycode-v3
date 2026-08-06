using TryCode.Native;

var tests = new (string Name, Action Run)[] {
    ("line is deterministic in both directions", LineIsSymmetric),
    ("clip constrains every primitive", ClipConstrainsDrawing),
    ("circle outline has expected cardinal pixels", CircleCardinals),
    ("camera transforms world coordinates", CameraTransformsCoordinates),
    ("palette remapping affects draws but not clear", PaletteRemapping),
    ("print advances and draws a stable glyph", PrintDrawsGlyph)
};

foreach (var test in tests)
{
    test.Run();
    Console.WriteLine($"PASS {test.Name}");
}
Console.WriteLine($"{tests.Length} deterministic framebuffer tests passed.");

static void LineIsSymmetric()
{
    var forward = new FrameBuffer(9, 7);
    var reverse = new FrameBuffer(9, 7);
    forward.Line(1, 1, 7, 5, 0xff112233);
    reverse.Line(7, 5, 1, 1, 0xff112233);
    Equal(forward.Pixels.ToArray(), reverse.Pixels.ToArray(), "reverse line raster differs");
    Equal(7, forward.Pixels.ToArray().Count(pixel => pixel != 0), "line pixel count");
}

static void ClipConstrainsDrawing()
{
    var frame = new FrameBuffer(8, 8);
    frame.SetClip(2, 3, 3, 2);
    frame.Rectangle(0, 0, 7, 7, 0xffabcdef, true);
    Equal(6, frame.Pixels.ToArray().Count(pixel => pixel != 0), "clipped fill count");
    Equal(0xffabcdefu, frame.PixelAt(2, 3), "clip top-left");
    Equal(0u, frame.PixelAt(5, 4), "clip right edge must be exclusive");
}

static void CircleCardinals()
{
    var frame = new FrameBuffer(11, 11);
    frame.Circle(5, 5, 3, 0xffffffff, false);
    Equal(0xffffffffu, frame.PixelAt(5, 2), "circle north");
    Equal(0xffffffffu, frame.PixelAt(8, 5), "circle east");
    Equal(0xffffffffu, frame.PixelAt(5, 8), "circle south");
    Equal(0xffffffffu, frame.PixelAt(2, 5), "circle west");
}

static void CameraTransformsCoordinates()
{
    var frame = new FrameBuffer(8, 8);
    var renderer = new ConsoleRenderer(frame, [0xff000000, 0xffffffff]);
    renderer.Camera(10, 20);
    renderer.Pixel(12, 23, 1);
    Equal(0xffffffffu, frame.PixelAt(2, 3), "camera pixel");
}

static void PaletteRemapping()
{
    uint[] palette = [0xff000000, 0xff112233, 0xffaabbcc];
    var frame = new FrameBuffer(4, 2);
    var renderer = new ConsoleRenderer(frame, palette);
    renderer.Remap(1, 2);
    renderer.Pixel(0, 0, 1);
    renderer.Clear(1);
    Equal(0xff112233u, frame.PixelAt(0, 0), "clear ignores draw remap");
    renderer.Pixel(1, 0, 1);
    Equal(0xffaabbccu, frame.PixelAt(1, 0), "draw uses remap");
    renderer.ResetPalette();
    renderer.Pixel(2, 0, 1);
    Equal(0xff112233u, frame.PixelAt(2, 0), "pal reset");
}

static void PrintDrawsGlyph()
{
    var frame = new FrameBuffer(8, 7);
    var renderer = new ConsoleRenderer(frame, [0xff000000, 0xffffffff]);
    Equal(4, renderer.Print("A", 0, 0, 1), "print cursor advance");
    Equal(0xffffffffu, frame.PixelAt(0, 0), "A top-left");
    Equal(0xffffffffu, frame.PixelAt(2, 0), "A top-right");
    Equal(0u, frame.PixelAt(1, 1), "A counter");
}

static void Equal<T>(T expected, T actual, string label) where T : notnull
{
    if (expected is Array expectedArray && actual is Array actualArray)
    {
        if (expectedArray.Length == actualArray.Length && expectedArray.Cast<object>().SequenceEqual(actualArray.Cast<object>())) return;
    }
    else if (EqualityComparer<T>.Default.Equals(expected, actual)) return;
    throw new InvalidOperationException($"{label}: expected {expected}, received {actual}");
}
