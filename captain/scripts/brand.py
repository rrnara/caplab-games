"""Draws Captain's app icons and splash image into assets/.

The mark: a gold ship's wheel with a sail at its hub, inside a ring of sea and rope colors.
Run from captain/: python3 scripts/brand.py
"""

import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
S = 4  # supersampling factor
N = 1024 * S  # working canvas size

NAVY = (7, 26, 44)
NAVY_HI = (16, 74, 110)
GOLD_LIGHT = (255, 228, 140)
GOLD = (255, 210, 90)
GOLD_DEEP = (238, 150, 40)
GREEN = (61, 220, 151)
GREEN_DEEP = (22, 170, 110)
# Board squares, in the order they appear around the game board.
BOARD = [(111, 195, 232), (233, 211, 160), (111, 195, 232), (255, 138, 91)]


def p(x):
    """1024-space units to working pixels."""
    return round(x * S)


def vertical_gradient(top, bottom, size=N):
    g = Image.new('RGBA', (1, 256))
    for y in range(256):
        t = y / 255
        g.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    return g.resize((size, size), Image.BILINEAR)


def diagonal_gradient(a, b, size=N):
    """a at top-left, b at bottom-right."""
    small = Image.new('RGBA', (64, 64))
    for y in range(64):
        for x in range(64):
            t = (x + y) / 126
            small.putpixel((x, y), tuple(round(u + (v - u) * t) for u, v in zip(a, b)) + (255,))
    return small.resize((size, size), Image.BILINEAR)


def background():
    """Navy with a soft glow behind the mark."""
    bg = Image.new('RGBA', (N, N), NAVY + (255,))
    glow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([p(170), p(150), p(854), p(834)], fill=NAVY_HI + (255,))
    glow = glow.filter(ImageFilter.GaussianBlur(p(120)))
    return Image.alpha_composite(bg, glow)


def ring_layer(alpha=235):
    """Thin segmented ring in board colors, a nod to the game board."""
    layer = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    r, w, count, gap = 452, 34, 22, 3.2
    box = [p(512 - r), p(512 - r), p(512 + r), p(512 + r)]
    step = 360 / count
    for i in range(count):
        start = -90 - step / 2 + i * step + gap / 2
        d.arc(box, start, start + step - gap, fill=BOARD[i % len(BOARD)] + (alpha,), width=p(w))
    return layer


def mark_layer():
    """A gold ship's wheel with a white sail at its hub, on transparent."""
    layer = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    mask = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(mask)
    cx = cy = 512
    # Handles: eight spokes running out past the rim, with round knobs.
    for k in range(8):
        a = math.radians(k * 45 + 22.5)
        x1, y1 = cx + 120 * math.cos(a), cy + 120 * math.sin(a)
        x2, y2 = cx + 370 * math.cos(a), cy + 370 * math.sin(a)
        d.line([(p(x1), p(y1)), (p(x2), p(y2))], fill=255, width=p(44))
        d.ellipse([p(x2 - 40), p(y2 - 40), p(x2 + 40), p(y2 + 40)], fill=255)
    # Rim, then the inner spokes and hub.
    d.ellipse([p(cx - 290), p(cy - 290), p(cx + 290), p(cy + 290)], fill=255)
    d.ellipse([p(cx - 222), p(cy - 222), p(cx + 222), p(cy + 222)], fill=0)
    for k in range(8):
        a = math.radians(k * 45 + 22.5)
        d.line([(p(cx + 100 * math.cos(a)), p(cy + 100 * math.sin(a))),
                (p(cx + 240 * math.cos(a)), p(cy + 240 * math.sin(a)))], fill=255, width=p(40))
    d.ellipse([p(cx - 130), p(cy - 130), p(cx + 130), p(cy + 130)], fill=255)

    shadow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    shadow.putalpha(mask.filter(ImageFilter.GaussianBlur(p(18))).point(lambda v: v * 0.55))
    shadow = shadow.transform(shadow.size, Image.AFFINE, (1, 0, 0, 0, 1, -p(14)))
    layer = Image.alpha_composite(layer, shadow)
    layer.paste(diagonal_gradient(GOLD_LIGHT, GOLD_DEEP), (0, 0), mask)

    # Teal hub with a white sailboat.
    hub = Image.new('L', (N, N), 0)
    ImageDraw.Draw(hub).ellipse([p(cx - 104), p(cy - 104), p(cx + 104), p(cy + 104)], fill=255)
    layer.paste(Image.new('RGBA', (N, N), (11, 58, 91, 255)), (0, 0), hub)
    sail = Image.new('L', (N, N), 0)
    sd = ImageDraw.Draw(sail)
    sd.polygon([(p(cx - 6), p(cy - 72)), (p(cx - 6), p(cy + 34)), (p(cx - 70), p(cy + 34))], fill=255)
    sd.polygon([(p(cx + 8), p(cy - 60)), (p(cx + 8), p(cy + 34)), (p(cx + 62), p(cy + 34))], fill=255)
    sd.polygon([(p(cx - 72), p(cy + 46)), (p(cx + 72), p(cy + 46)), (p(cx + 50), p(cy + 74)), (p(cx - 50), p(cy + 74))], fill=255)
    layer.paste(Image.new('RGBA', (N, N), (244, 245, 255, 255)), (0, 0), sail)
    return layer


def down(img, size):
    return img.resize((size, size), Image.LANCZOS)


def scaled(layer, factor):
    """Shrink a full-canvas layer about the center (for Android's safe zone)."""
    small = layer.resize((round(N * factor), round(N * factor)), Image.LANCZOS)
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    off = (N - small.width) // 2
    out.alpha_composite(small, (off, off))
    return out


def font(size):
    path = '/System/Library/Fonts/Avenir Next.ttc'
    for i in range(12):
        try:
            f = ImageFont.truetype(path, size, index=i)
        except OSError:
            break
        if f.getname()[1] in ('Heavy', 'Bold'):
            best = f
            if f.getname()[1] == 'Heavy':
                return f
    return best


def main():
    mark = mark_layer()
    ring = ring_layer()
    full = Image.alpha_composite(Image.alpha_composite(background(), ring), mark)

    # iOS / store icon: full bleed, no transparency.
    down(full, 1024).convert('RGB').save(os.path.join(OUT, 'icon.png'))
    down(full, 48).convert('RGB').save(os.path.join(OUT, 'favicon.png'))

    # Android adaptive icon: background and a foreground kept inside the 66% safe zone.
    down(background(), 512).convert('RGB').save(os.path.join(OUT, 'android-icon-background.png'))
    fg = scaled(Image.alpha_composite(ring, mark), 0.70)
    down(fg, 512).save(os.path.join(OUT, 'android-icon-foreground.png'))
    # Solid shapes only: drop shadows (low alpha) and the navy outline (dark), so the C and arrow stay separate.
    m = scaled(mark, 0.70)
    solid = Image.eval(m.getchannel('A'), lambda v: 255 if v > 200 else 0)
    bright = Image.eval(m.convert('L'), lambda v: 255 if v > 70 else 0)
    white = Image.new('RGBA', (N, N), (255, 255, 255, 255))
    white.putalpha(Image.composite(solid, Image.new('L', (N, N), 0), bright))
    down(white, 432).save(os.path.join(OUT, 'android-icon-monochrome.png'))

    # In-app logo (home screen): ring and mark on transparent, cropped tight.
    emblem_only = Image.alpha_composite(ring, mark).crop((p(40), p(40), p(984), p(984)))
    emblem_only.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'logo.png'))

    # Splash: mark and ring above the wordmark, transparent (the splash background is navy).
    splash = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    emblem = scaled(Image.alpha_composite(ring_layer(), mark), 0.6)
    emblem = emblem.transform(emblem.size, Image.AFFINE, (1, 0, 0, 0, 1, p(130)))
    splash = Image.alpha_composite(splash, emblem)
    d = ImageDraw.Draw(splash)
    f = font(p(118))
    text, spacing = 'CAPTAIN', p(22)
    widths = [d.textlength(ch, font=f) for ch in text]
    x = (N - (sum(widths) + spacing * (len(text) - 1))) / 2
    y = p(830)
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=f, fill=(244, 245, 255, 255), anchor='ls')
        x += w + spacing
    tf = font(p(40))
    d.text((N / 2, p(910)), 'RULE THE TRADE WINDS', font=tf, fill=GOLD + (255,), anchor='ms')
    down(splash, 1024).save(os.path.join(OUT, 'splash-icon.png'))


if __name__ == '__main__':
    main()
