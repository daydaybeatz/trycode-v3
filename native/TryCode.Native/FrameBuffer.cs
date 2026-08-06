namespace TryCode.Native;

internal sealed class FrameBuffer
{
    private readonly uint[] _pixels;
    public int Width { get; }
    public int Height { get; }

    public FrameBuffer(int width, int height)
    {
        Width = width;
        Height = height;
        _pixels = new uint[width * height];
    }

    public void Clear(uint color) => Array.Fill(_pixels, color);

    public void Pixel(int x, int y, uint color)
    {
        if ((uint)x < Width && (uint)y < Height) _pixels[y * Width + x] = color;
    }

    public void Rectangle(int x0, int y0, int x1, int y1, uint color, bool fill)
    {
        (x0, x1) = (Math.Min(x0, x1), Math.Max(x0, x1));
        (y0, y1) = (Math.Min(y0, y1), Math.Max(y0, y1));
        if (fill)
        {
            for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) Pixel(x, y, color);
            return;
        }
        for (var x = x0; x <= x1; x++) { Pixel(x, y0, color); Pixel(x, y1, color); }
        for (var y = y0; y <= y1; y++) { Pixel(x0, y, color); Pixel(x1, y, color); }
    }

    public string ToBase64()
    {
        var bytes = new byte[_pixels.Length * 4];
        Buffer.BlockCopy(_pixels, 0, bytes, 0, bytes.Length);
        return Convert.ToBase64String(bytes);
    }
}

