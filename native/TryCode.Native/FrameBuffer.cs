namespace TryCode.Native;

/// <summary>A deterministic, allocation-free (while drawing) BGRA software surface.</summary>
internal sealed class FrameBuffer
{
    private readonly uint[] _pixels;
    private int _clipX;
    private int _clipY;
    private int _clipRight;
    private int _clipBottom;

    public int Width { get; }
    public int Height { get; }
    internal ReadOnlySpan<uint> Pixels => _pixels;

    public FrameBuffer(int width, int height)
    {
        if (width <= 0 || height <= 0) throw new ArgumentOutOfRangeException(nameof(width));
        Width = width;
        Height = height;
        _pixels = new uint[checked(width * height)];
        ResetClip();
    }

    public void ResetClip() => SetClip(0, 0, Width, Height);

    public void SetClip(int x, int y, int width, int height)
    {
        var right = (long)x + Math.Max(0, width);
        var bottom = (long)y + Math.Max(0, height);
        _clipX = Math.Clamp(x, 0, Width);
        _clipY = Math.Clamp(y, 0, Height);
        _clipRight = (int)Math.Clamp(right, 0, Width);
        _clipBottom = (int)Math.Clamp(bottom, 0, Height);
    }

    public void Clear(uint color) => Array.Fill(_pixels, color);

    public uint PixelAt(int x, int y) =>
        (uint)x < Width && (uint)y < Height ? _pixels[y * Width + x] : 0;

    public void Pixel(int x, int y, uint color)
    {
        if (x >= _clipX && x < _clipRight && y >= _clipY && y < _clipBottom)
            _pixels[y * Width + x] = color;
    }

    public void Line(int x0, int y0, int x1, int y1, uint color)
    {
        var dx = Math.Abs(x1 - x0);
        var sx = x0 < x1 ? 1 : -1;
        var dy = -Math.Abs(y1 - y0);
        var sy = y0 < y1 ? 1 : -1;
        var error = dx + dy;
        while (true)
        {
            Pixel(x0, y0, color);
            if (x0 == x1 && y0 == y1) break;
            var twice = 2 * error;
            if (twice >= dy) { error += dy; x0 += sx; }
            if (twice <= dx) { error += dx; y0 += sy; }
        }
    }

    public void Rectangle(int x0, int y0, int x1, int y1, uint color, bool fill)
    {
        (x0, x1) = (Math.Min(x0, x1), Math.Max(x0, x1));
        (y0, y1) = (Math.Min(y0, y1), Math.Max(y0, y1));
        if (fill)
        {
            var left = Math.Max(x0, _clipX);
            var right = Math.Min(x1, _clipRight - 1);
            var top = Math.Max(y0, _clipY);
            var bottom = Math.Min(y1, _clipBottom - 1);
            if (left > right || top > bottom) return;
            for (var y = top; y <= bottom; y++)
                Array.Fill(_pixels, color, y * Width + left, right - left + 1);
            return;
        }
        Line(x0, y0, x1, y0, color);
        Line(x1, y0, x1, y1, color);
        Line(x1, y1, x0, y1, color);
        Line(x0, y1, x0, y0, color);
    }

    public void Circle(int centerX, int centerY, int radius, uint color, bool fill)
    {
        radius = Math.Abs(radius);
        var x = radius;
        var y = 0;
        var error = 1 - radius;
        while (x >= y)
        {
            if (fill)
            {
                Line(centerX - x, centerY + y, centerX + x, centerY + y, color);
                Line(centerX - x, centerY - y, centerX + x, centerY - y, color);
                Line(centerX - y, centerY + x, centerX + y, centerY + x, color);
                Line(centerX - y, centerY - x, centerX + y, centerY - x, color);
            }
            else
            {
                Pixel(centerX + x, centerY + y, color); Pixel(centerX + y, centerY + x, color);
                Pixel(centerX - y, centerY + x, color); Pixel(centerX - x, centerY + y, color);
                Pixel(centerX - x, centerY - y, color); Pixel(centerX - y, centerY - x, color);
                Pixel(centerX + y, centerY - x, color); Pixel(centerX + x, centerY - y, color);
            }
            y++;
            if (error < 0) error += 2 * y + 1;
            else { x--; error += 2 * (y - x) + 1; }
        }
    }

    public string ToBase64()
    {
        var bytes = new byte[_pixels.Length * sizeof(uint)];
        Buffer.BlockCopy(_pixels, 0, bytes, 0, bytes.Length);
        return Convert.ToBase64String(bytes);
    }
}
