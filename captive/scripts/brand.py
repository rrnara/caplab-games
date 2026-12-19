"""Draws Captive's app icons and splash image into assets/.

The mark: a gold street lamp lighting six small figures, inside a ring of the token colours.
Run from captive/: python3 scripts/brand.py
"""

import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
S = 4  # supersampling factor
N = 1024 * S  # working canvas size

NAVY = (17, 19, 28)
NAVY_HI = (52, 58, 96)
GOLD_LIGHT = (255, 228, 140)
GOLD = (255, 210, 90)
GOLD_DEEP = (238, 150, 40)
GREEN = (61, 220, 151)
GREEN_DEEP = (22, 170, 110)
# The six tokens' colours.
TOKENS = [(79, 209, 197), (246, 135, 179), (246, 173, 85), (154, 230, 180), (183, 148, 244), (144, 205, 244)]
BOARD = TOKENS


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
    r, w, count, gap = 452, 30, 24, 3.2
    box = [p(512 - r), p(512 - r), p(512 + r), p(512 + r)]
    step = 360 / count
    for i in range(count):
        start = -90 - step / 2 + i * step + gap / 2
        d.arc(box, start, start + step - gap, fill=BOARD[i % len(BOARD)] + (alpha,), width=p(w))
    return layer


def mark_layer():
    """A gold street lamp throwing a cone of light, on transparent."""
    layer = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    cx = 512
    # The light cone, soft and warm.
    cone = Image.new('L', (N, N), 0)
    ImageDraw.Draw(cone).polygon([(p(cx - 70), p(470)), (p(cx + 70), p(470)), (p(cx + 250), p(800)), (p(cx - 250), p(800))], fill=150)
    cone = cone.filter(ImageFilter.GaussianBlur(p(26)))
    layer.paste(Image.new('RGBA', (N, N), GOLD_LIGHT + (255,)), (0, 0), cone)
    # Glow round the lantern.
    glow = Image.new('L', (N, N), 0)
    ImageDraw.Draw(glow).ellipse([p(cx - 150), p(290), p(cx + 150), p(560)], fill=200)
    glow = glow.filter(ImageFilter.GaussianBlur(p(60)))
    layer = Image.alpha_composite(layer, Image.merge('RGBA', [Image.new('L', (N, N), c) for c in GOLD] + [glow]))
    mask = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(mask)
    # Cap, lantern frame and the bracket arm.
    d.polygon([(p(cx - 110), p(330)), (p(cx + 110), p(330)), (p(cx + 40), p(270)), (p(cx - 40), p(270))], fill=255)
    d.ellipse([p(cx - 18), p(238), p(cx + 18), p(274)], fill=255)
    d.polygon([(p(cx - 100), p(342)), (p(cx + 100), p(342)), (p(cx + 72), p(470)), (p(cx - 72), p(470))], fill=255)
    d.rectangle([p(cx - 90), p(470), p(cx + 90), p(492)], fill=255)
    # Panes cut out (they're filled with light below).
    d.polygon([(p(cx - 80), p(360)), (p(cx - 12), p(360)), (p(cx - 12), p(456)), (p(cx - 60), p(456))], fill=0)
    d.polygon([(p(cx + 12), p(360)), (p(cx + 80), p(360)), (p(cx + 60), p(456)), (p(cx + 12), p(456))], fill=0)
    shadow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    shadow.putalpha(mask.filter(ImageFilter.GaussianBlur(p(16))).point(lambda v: v * 0.5))
    layer = Image.alpha_composite(layer, shadow.transform(shadow.size, Image.AFFINE, (1, 0, 0, 0, 1, -p(10))))
    layer.paste(diagonal_gradient(GOLD_LIGHT, GOLD_DEEP), (0, 0), mask)
    panes = Image.new('L', (N, N), 0)
    pd = ImageDraw.Draw(panes)
    pd.polygon([(p(cx - 80), p(360)), (p(cx - 12), p(360)), (p(cx - 12), p(456)), (p(cx - 60), p(456))], fill=255)
    pd.polygon([(p(cx + 12), p(360)), (p(cx + 80), p(360)), (p(cx + 60), p(456)), (p(cx + 12), p(456))], fill=255)
    layer.paste(Image.new('RGBA', (N, N), (255, 250, 220, 255)), (0, 0), panes)
    # Six little figures in the light, one per token colour.
    for i, col in enumerate(TOKENS):
        x = cx - 200 + i * 80
        y = 740 - (40 if i in (2, 3) else 0)
        f = Image.new('L', (N, N), 0)
        fd = ImageDraw.Draw(f)
        fd.ellipse([p(x - 20), p(y - 70), p(x + 20), p(y - 30)], fill=255)
        fd.rounded_rectangle([p(x - 28), p(y - 26), p(x + 28), p(y + 40)], radius=p(22), fill=255)
        layer.paste(Image.new('RGBA', (N, N), col + (255,)), (0, 0), f)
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
    text, spacing = 'CAPTIVE', p(22)
    widths = [d.textlength(ch, font=f) for ch in text]
    x = (N - (sum(widths) + spacing * (len(text) - 1))) / 2
    y = p(830)
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=f, fill=(244, 245, 255, 255), anchor='ls')
        x += w + spacing
    tf = font(p(40))
    d.text((N / 2, p(910)), 'WHO ARE YOU HIDING?', font=tf, fill=GOLD + (255,), anchor='ms')
    down(splash, 1024).save(os.path.join(OUT, 'splash-icon.png'))


if __name__ == '__main__':
    main()
