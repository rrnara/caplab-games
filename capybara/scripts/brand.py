"""Draws Capybara's app icons and splash image into assets/.

The mark: a capybara floating in the pond with a duckling perched on its head,
drawn from the same vector shapes the game uses (src/components/Critters.tsx).
Run from capybara/: python3 scripts/brand.py
"""

import os
import re

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
S = 4
N = 1024 * S

FUR = (180, 124, 75)
FUR_FAR = (148, 98, 58)
FUR_LIGHT = (207, 155, 105)
SNOUT = (110, 69, 39)
SNOUT_SOFT = (145, 96, 57)  # snout patch blended into the fur
NOSE = (59, 36, 20)
EAR = (126, 80, 48)
BLUSH = (242, 140, 122)
DUCK = (255, 212, 92)
DUCK_WING = (242, 190, 60)
BEAK = (240, 138, 60)
SKY = (196, 236, 240)
SKY_DEEP = (143, 211, 238)
WATER = (95, 178, 196)
WATER_DEEP = (63, 143, 167)
BG_SOLID = (151, 214, 228)

BODY = 'M -82 -42 C -86 -84 -44 -104 6 -101 C 46 -99 68 -86 72 -62 C 75 -40 66 -16 36 -13 L -40 -13 C -70 -14 -80 -24 -82 -42 Z'
HEAD = 'M 40 -92 C 48 -112 92 -114 112 -101 C 126 -92 130 -74 125 -63 C 120 -53 104 -50 88 -52 L 58 -56 C 44 -60 34 -76 40 -92 Z'


def path_points(d, steps=40):
    """Absolute M/L/C/Z path to a polygon."""
    toks = re.findall(r'[MLCZ]|-?\d+\.?\d*', d)
    pts, cur, i = [], (0.0, 0.0), 0
    while i < len(toks):
        t = toks[i]
        if t in 'ML':
            cur = (float(toks[i + 1]), float(toks[i + 2]))
            pts.append(cur)
            i += 3
        elif t == 'C':
            p1 = (float(toks[i + 1]), float(toks[i + 2]))
            p2 = (float(toks[i + 3]), float(toks[i + 4]))
            p3 = (float(toks[i + 5]), float(toks[i + 6]))
            for k in range(1, steps + 1):
                u = k / steps
                a, b, c, e = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u * u, u ** 3
                pts.append((a * cur[0] + b * p1[0] + c * p2[0] + e * p3[0], a * cur[1] + b * p1[1] + c * p2[1] + e * p3[1]))
            cur = p3
            i += 7
        else:
            i += 1
    return pts


class Pen:
    """Draws capybara-unit shapes onto a canvas, scaled and placed."""

    def __init__(self, img, cx, cy, scale):
        self.d = ImageDraw.Draw(img)
        self.cx, self.cy, self.k = cx, cy, scale

    def xy(self, x, y):
        return (self.cx + x * self.k, self.cy + y * self.k)

    def poly(self, d, fill):
        self.d.polygon([self.xy(x, y) for x, y in path_points(d)], fill=fill)

    def oval(self, x, y, w, h, fill):
        a, b = self.xy(x, y), self.xy(x + w, y + h)
        self.d.ellipse([a, b], fill=fill)

    def circle(self, x, y, r, fill):
        self.oval(x - r, y - r, 2 * r, 2 * r, fill)

    def line(self, pts, fill, width):
        self.d.line([self.xy(x, y) for x, y in pts], fill=fill, width=round(width * self.k), joint='curve')


def capybara(img, cx, cy, scale, water=True):
    pen = Pen(img, cx, cy, scale)
    pen.poly(BODY, FUR)
    pen.line([(-62, -78), (-42, -93), (0, -96), (30, -91)], FUR_LIGHT, 6)
    pen.circle(47, -104, 7, FUR_FAR)
    pen.poly(HEAD, FUR)
    pen.oval(106, -91, 20, 30, SNOUT_SOFT)
    pen.oval(118, -87, 5, 7, NOSE)
    pen.circle(91, -73, 7, BLUSH)
    pen.oval(80.5, -96, 7.5, 8.5, NOSE)
    pen.circle(85.6, -94, 1.6, (255, 255, 255))
    pen.circle(57, -106, 8, EAR)
    pen.circle(58, -105, 4, SNOUT)
    pen.line([(108, -60), (113, -57), (119, -61)], NOSE, 1.8)
    if water:
        a = pen.xy(-200, -48)
        img_draw = ImageDraw.Draw(img)
        img_draw.rectangle([a, (cx + 260 * scale, cy + 200 * scale)], fill=WATER)
        for k, alpha in ((1.0, 200), (1.25, 110)):
            w, h = 230 * k, 14 * k
            img_draw.ellipse([pen.xy(10 - w / 2, -48 - h / 2), pen.xy(10 + w / 2, -48 + h / 2)], outline=(255, 255, 255, alpha), width=round(2.4 * scale))
    # Duckling on its head.
    dx, dy = 80, -111
    d = Pen(img, cx + dx * scale, cy + dy * scale, scale * 1.15)
    d.poly('M -9 -9 L -14 -13 L -8 -12 Z', DUCK_WING)
    d.oval(-10, -14, 20, 13, DUCK)
    d.oval(-6, -11, 10, 6, DUCK_WING)
    d.circle(6, -19, 6.5, DUCK)
    d.poly('M 11.5 -20 L 16.5 -18.2 L 11.5 -16.4 Z', BEAK)
    d.circle(8.2, -20.5, 1.4, NOSE)


def gradient(top, bottom):
    g = Image.new('RGBA', (1, 256))
    for y in range(256):
        t = y / 255
        g.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    return g.resize((N, N), Image.BILINEAR)


def mark(transparent=False, scale=3.2, water=True):
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    capybara(img, N * 0.44, N * 0.62, scale * S, water=water)
    return img


def save(img, name, size):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name))


def main():
    # Full icon: sky, a pond, the capybara floating with its passenger.
    icon = gradient(SKY, SKY_DEEP)
    sun = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    ImageDraw.Draw(sun).ellipse([N * 0.68, N * 0.1, N * 0.9, N * 0.32], fill=(255, 227, 138, 255))
    icon = Image.alpha_composite(icon, sun)
    capybara(icon, N * 0.44, N * 0.76, 3.5 * S)
    save(icon.convert('RGB'), 'icon.png', 1024)
    save(icon.convert('RGB'), 'favicon.png', 48)

    # Android adaptive icon: the mark inside the safe zone on a sky background.
    fg = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    capybara(fg, N * 0.45, N * 0.68, 2.2 * S, water=False)
    clear = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    save(fg, 'android-icon-foreground.png', 1024)
    save(Image.new('RGB', (N, N), BG_SOLID), 'android-icon-background.png', 1024)
    mono = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    capybara(mono, N * 0.45, N * 0.68, 2.2 * S, water=False)
    alpha = mono.split()[3]
    white = Image.new('RGBA', (N, N), (255, 255, 255, 255))
    save(Image.composite(white, clear, alpha), 'android-icon-monochrome.png', 1024)

    # Splash and in-app logo: the capybara and duckling, no water square.
    logo = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    capybara(logo, N * 0.43, N * 0.7, 3.4 * S, water=False)
    save(logo, 'splash-icon.png', 1024)
    save(logo, 'logo.png', 512)


if __name__ == '__main__':
    main()
