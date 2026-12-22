"""Draws Capacity's app icons, logo and splash image into assets/.

The mark: a pipe bends down and pours into a bucket filled exactly to its dashed target line.
Run from capacity/: python3 scripts/brand.py
"""

import os

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
S = 4
N = 1024 * S

TOP = (59, 167, 224)
BOTTOM = (31, 111, 168)
PIPE = (226, 236, 244)
PIPE_EDGE = (34, 56, 77)
WATER = (120, 205, 245)
WATER_DEEP = (59, 167, 224)
BUCKET = (255, 255, 255)
LINE = (34, 168, 107)


def gradient(size):
    im = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(im)
    for y in range(size):
        t = y / size
        d.line([(0, y), (size, y)], fill=tuple(int(TOP[i] + (BOTTOM[i] - TOP[i]) * t) for i in range(3)))
    return im


def mark(d, cx, cy, s, mono=None):
    """The pipe, stream and bucket centred near (cx, cy), scale s (1 = full icon)."""
    k = lambda v: v * s * S
    col = lambda c: mono if mono else c
    w = k(70)
    # Pipe: in from the left, round the bend, down to the spout.
    x0, y0 = cx - k(330), cy - k(250)
    bx, by = cx - k(40), cy - k(250)
    sx, sy = cx - k(40), cy - k(140)
    for width, c in ((w + k(22), PIPE_EDGE), (w, PIPE)):
        d.line([(x0, y0), (bx - k(60), by)], fill=col(c), width=int(width))
        d.arc([bx - k(120), by, bx, by + k(120)], 270, 360, fill=col(c), width=int(width))
        d.line([(bx - k(60) + k(60), by + k(60)), (sx, sy)], fill=col(c), width=int(width))
        r = width / 2
        d.ellipse([x0 - r, y0 - r, x0 + r, y0 + r], fill=col(c))
    # Spout rim.
    d.rounded_rectangle([sx - k(58), sy - k(6), sx + k(58), sy + k(30)], radius=k(10), fill=col(PIPE_EDGE))
    # Stream.
    d.rounded_rectangle([sx - k(20), sy + k(30), sx + k(20), cy + k(120)], radius=k(18), fill=col(WATER))
    # Bucket: a tapered tub.
    tl, tr = (cx - k(230), cy + k(10)), (cx + k(230), cy + k(10))
    br, bl = (cx + k(180), cy + k(330)), (cx - k(180), cy + k(330))
    d.polygon([tl, tr, br, bl], fill=col(PIPE_EDGE))
    inset = k(22)
    itl, itr = (tl[0] + inset, tl[1] + inset), (tr[0] - inset, tr[1] + inset)
    ibr, ibl = (br[0] - inset * 0.8, br[1] - inset), (bl[0] + inset * 0.8, bl[1] - inset)
    d.polygon([itl, itr, ibr, ibl], fill=col(BUCKET))
    # Water up to the line.
    level = cy + k(120)
    f = (level - itl[1]) / (ibl[1] - itl[1])
    lx = itl[0] + (ibl[0] - itl[0]) * f
    rx = itr[0] + (ibr[0] - itr[0]) * f
    d.polygon([(lx, level), (rx, level), ibr, ibl], fill=col(WATER_DEEP))
    # Dashed target line, right at the water's surface.
    x = lx - k(30)
    while x < rx + k(30):
        d.line([(x, level), (min(x + k(46), rx + k(30)), level)], fill=col(LINE) if not mono else (255, 255, 255), width=int(k(16)))
        x += k(72)


def icon():
    im = gradient(N)
    mark(ImageDraw.Draw(im), N / 2 + 30 * S, N / 2 - 20 * S, 1.0)
    return im.resize((1024, 1024), Image.LANCZOS)


def foreground(mono=None):
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    mark(ImageDraw.Draw(im), N / 2 + 20 * S, N / 2 - 10 * S, 0.62, mono)
    return im.resize((1024, 1024), Image.LANCZOS)


def main():
    ic = icon()
    ic.save(os.path.join(OUT, 'icon.png'))
    ic.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'logo.png'))
    ic.resize((48, 48), Image.LANCZOS).save(os.path.join(OUT, 'favicon.png'))
    foreground().save(os.path.join(OUT, 'android-icon-foreground.png'))
    foreground((255, 255, 255, 255)).save(os.path.join(OUT, 'android-icon-monochrome.png'))
    gradient(1024).save(os.path.join(OUT, 'android-icon-background.png'))
    foreground().save(os.path.join(OUT, 'splash-icon.png'))


if __name__ == '__main__':
    main()
