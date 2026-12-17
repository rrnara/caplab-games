"""Draws Capital's app icons and splash image into assets/.

The mark: a gold "C" with a green growth arrow breaking out of its opening,
inside a ring of board-square colors. Run from capital/: python3 scripts/brand.py
"""

import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
S = 4  # supersampling factor
N = 1024 * S  # working canvas size

NAVY = (14, 16, 32)
NAVY_HI = (40, 46, 92)
GOLD_LIGHT = (255, 228, 140)
GOLD = (255, 210, 90)
GOLD_DEEP = (238, 150, 40)
GREEN = (61, 220, 151)
GREEN_DEEP = (22, 170, 110)
# Board squares, in the order they appear around the game board.
BOARD = [(255, 210, 90), (61, 220, 151), (255, 181, 71), (124, 140, 255), (255, 92, 122), (61, 220, 151),
         (124, 140, 255), (201, 155, 255), (61, 220, 151), (255, 181, 71), (124, 140, 255)]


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
    """The gold C and the green arrow, on transparent."""
    layer = Image.new('RGBA', (N, N), (0, 0, 0, 0))

    # Gold C: thick arc open toward the upper right, with round caps.
    r, w = 300, 112
    start, end = 44, 316  # degrees, clockwise from 3 o'clock: opens to the right
    c_mask = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(c_mask)
    rc = r - w / 2
    d.arc([p(512 - r), p(512 - r), p(512 + r), p(512 + r)], start, end, fill=255, width=p(w))
    for a in (start, end):
        cx = 512 + rc * math.cos(math.radians(a))
        cy = 512 + rc * math.sin(math.radians(a))
        d.ellipse([p(cx - w / 2), p(cy - w / 2), p(cx + w / 2), p(cy + w / 2)], fill=255)

    shadow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    shadow.putalpha(c_mask.filter(ImageFilter.GaussianBlur(p(18))).point(lambda v: v * 0.55))
    shadow = shadow.transform(shadow.size, Image.AFFINE, (1, 0, 0, 0, 1, -p(14)))
    layer = Image.alpha_composite(layer, shadow)
    gold = diagonal_gradient(GOLD_LIGHT, GOLD_DEEP)
    layer.paste(gold, (0, 0), c_mask)

    # Highlight along the C's inner top edge.
    hl = Image.new('L', (N, N), 0)
    ImageDraw.Draw(hl).arc([p(512 - r + 14), p(512 - r + 14), p(512 + r - 14), p(512 + r - 14)], 160, 290,
                           fill=120, width=p(10))
    hl = Image.composite(hl, Image.new('L', (N, N), 0), c_mask).filter(ImageFilter.GaussianBlur(p(4)))
    white = Image.new('RGBA', (N, N), (255, 255, 255, 255))
    white.putalpha(hl)
    layer = Image.alpha_composite(layer, white)

    # Green growth arrow: a rising zigzag that breaks out through the C's opening.
    pts = [(300, 640), (430, 516), (520, 584), (716, 384)]
    tip = (838, 266)
    lw = 78
    a_mask = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(a_mask)
    d.line([(p(x), p(y)) for x, y in pts], fill=255, width=p(lw), joint='curve')
    for x, y in pts[:-1]:
        d.ellipse([p(x - lw / 2), p(y - lw / 2), p(x + lw / 2), p(y + lw / 2)], fill=255)
    # Arrowhead along the last segment's direction.
    (bx, by), (tx, ty) = pts[-1], tip
    ang = math.atan2(ty - by, tx - bx)
    head_w = 112
    perp = ang + math.pi / 2
    base = (tx - 150 * math.cos(ang), ty - 150 * math.sin(ang))
    left = (base[0] + head_w * math.cos(perp), base[1] + head_w * math.sin(perp))
    right = (base[0] - head_w * math.cos(perp), base[1] - head_w * math.sin(perp))
    d.polygon([(p(tx), p(ty)), (p(left[0]), p(left[1])), (p(right[0]), p(right[1]))], fill=255)
    d.line([(p(bx), p(by)), (p(base[0] + 70 * math.cos(ang)), p(base[1] + 70 * math.sin(ang)))], fill=255, width=p(lw))

    # Close hairline gaps where the shaft meets the head.
    a_mask = a_mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))

    # Navy outline so the arrow reads cleanly where it overlaps the C.
    outline = a_mask.filter(ImageFilter.MaxFilter(p(22) | 1))
    navy = Image.new('RGBA', (N, N), NAVY + (255,))
    layer.paste(navy, (0, 0), Image.composite(outline, Image.new('L', (N, N), 0), c_mask))
    a_shadow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    a_shadow.putalpha(a_mask.filter(ImageFilter.GaussianBlur(p(16))).point(lambda v: v * 0.5))
    a_shadow = a_shadow.transform(a_shadow.size, Image.AFFINE, (1, 0, 0, 0, 1, -p(12)))
    layer = Image.alpha_composite(layer, a_shadow)
    layer.paste(vertical_gradient((120, 245, 190), GREEN_DEEP), (0, 0), a_mask)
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
    text, spacing = 'CAPITAL', p(22)
    widths = [d.textlength(ch, font=f) for ch in text]
    x = (N - (sum(widths) + spacing * (len(text) - 1))) / 2
    y = p(830)
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=f, fill=(244, 245, 255, 255), anchor='ls')
        x += w + spacing
    tf = font(p(40))
    d.text((N / 2, p(910)), 'BACK BOLD STARTUPS', font=tf, fill=GOLD + (255,), anchor='ms')
    down(splash, 1024).save(os.path.join(OUT, 'splash-icon.png'))


if __name__ == '__main__':
    main()
