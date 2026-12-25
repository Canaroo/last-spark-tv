"""The papier-mache machine. Turns flat SVG shapes into lumpy, painted, newsprint-covered sculptures.

Each layer is a shape with a colour and a height. Layers are puffed up, covered in overlapping torn
strips, painted thinly enough for newsprint to show, then lit from the top left.
Needs: pip install numpy scipy pillow resvg-py fonttools brotli
"""
import io
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import resvg_py

WORDS = ('spark fire left right keep pass candle night paper glue paint torn strip fox owl frog bear lion '
         'rabbit cow last lit shake luck push steal burn glow table family round winner news today late').split()

def rgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def noise(shape, size, rng):
    h, w = shape; g = rng.standard_normal((int(h / size) + 4, int(w / size) + 4))
    y = np.linspace(1, 1 + h / size, h); x = np.linspace(1, 1 + w / size, w)
    n = nd.map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3, mode='nearest')
    return n / (n.std() + 1e-6)

@lru_cache
def newsprint(px=11):
    """A page of made-up news, 1 = ink."""
    rng = np.random.default_rng(3); im = Image.new('L', (1024, 1024), 0); d = ImageDraw.Draw(im)
    base = '/usr/share/fonts/truetype/liberation/LiberationSerif-'
    f, b = ImageFont.truetype(base + 'Regular.ttf', px), ImageFont.truetype(base + 'Bold.ttf', px * 3)
    for col in range(0, 1024, 170):
        y = int(rng.integers(0, 30))
        while y < 1024:
            if rng.random() < .05:
                d.text((col, y), rng.choice(WORDS).upper(), font=b, fill=230); y += px * 3 + 6; continue
            t = ''
            while d.textlength(t, font=f) < 148: t += rng.choice(WORDS) + ' '
            while d.textlength(t, font=f) > 160: t = t[:-1]
            d.text((col, y), t, font=f, fill=200); y += int(px * 1.18)
    return np.asarray(im, float) / 255

def strips(shape, size, rng, cover=3.2):
    """Overlapping torn strips: returns relief, tone per strip, printed ink, torn edges."""
    h, w = shape; L, W = size * 2.6, size
    relief, tone, ink, edge = (np.zeros(shape) for _ in range(4))
    page = newsprint(int(max(13, size * .2))); ragged = noise(shape, max(2.5, size / 14), rng) * size * .035 + noise(shape, size / 3, rng) * size * .05
    for _ in range(int(cover * h * w / (L * W)) + 6):
        cy, cx, a = rng.uniform(-W, h + W), rng.uniform(-W, w + W), rng.uniform(0, np.pi)
        l, k = L * rng.uniform(.6, 1.1) / 2, W * rng.uniform(.7, 1.15) / 2; R = int(np.hypot(l, k)) + 8
        y0, y1, x0, x1 = max(0, int(cy) - R), min(h, int(cy) + R), max(0, int(cx) - R), min(w, int(cx) + R)
        if y0 >= y1 or x0 >= x1: continue
        s = np.s_[y0:y1, x0:x1]; yy, xx = np.mgrid[y0:y1, x0:x1]
        u = (xx - cx) * np.cos(a) + (yy - cy) * np.sin(a); v = (yy - cy) * np.cos(a) - (xx - cx) * np.sin(a)
        d = np.minimum(l - abs(u), k - abs(v)) + ragged[s]; m = smooth(-1, 1, d); e = smooth(size * .1, 0, abs(d))
        relief[s] = relief[s] * (1 - m) + (nd.uniform_filter(relief[s], 9) + 1) * m
        tone[s] = tone[s] * (1 - m) + rng.uniform(-1, 1) * m
        ox, oy = rng.integers(0, 1024, 2)
        ink[s] = ink[s] * (1 - m) + page[(v + oy).astype(int) % 1024, (u + ox).astype(int) % 1024] * m
        edge[s] = np.maximum(edge[s] * (1 - m), e * (d > -1))
    return relief - nd.gaussian_filter(relief, size / 2), tone, ink, edge

class Layer:
    def __init__(self, svg, color, puff=10, r=18, paint=True, cast=0):
        self.svg, self.color, self.puff, self.r, self.paint, self.cast = svg, color, puff, r, paint, cast

def mask(svg, box, w, h):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" width="{w}" height="{h}" preserveAspectRatio="none"><g fill="#fff" stroke-linecap="round" stroke-linejoin="round">{svg}</g></svg>'
    im = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=s)))).convert('RGBA')
    return np.asarray(im, float)[..., 3] / 255

def sculpt(layers, w, h, box=None, seed=1, strip=46, lump=2.2, wear=.5, relief=1.6, shadow=True, dark=0, tile=False, ss=2):
    """Returns an RGBA image, w by h. Drawn at `ss` times the size, then shrunk."""
    W, H = w * ss, h * ss; k = ss * w / (float((box or f'0 0 {w} {h}').split()[2])); box = box or f'0 0 {w} {h}'
    rng = np.random.default_rng(seed); shp = (H, W); strip *= ss
    hs, tone, ink, edge = strips(shp, strip, rng)
    wy, wx = (noise(shp, 24 * ss, rng) * lump * ss * .7 + noise(shp, 7 * ss, rng) * lump * ss * .22 for _ in range(2))
    yy, xx = np.mgrid[0:H, 0:W]
    Z, A, col, bare = np.zeros(shp), np.zeros(shp), np.zeros((H, W, 3)), np.zeros(shp)
    for l in layers:
        m = mask(l.svg, box, W, H)
        if not tile: m = nd.map_coordinates(m, [yy + wy, xx + wx], order=1, mode='nearest')
        if l.cast:
            c = l.cast * k; sh = nd.gaussian_filter(nd.shift(m, (c, c * .6), order=1), c * .7) * (1 - m) * .5
            col *= (1 - sh)[..., None]
        d = nd.distance_transform_edt(m > .5); r = l.r * k; q = 1 - np.clip(d / r, 0, 1)
        dome = l.puff * k * np.sqrt(np.maximum(0, 1 - q * q))
        under = nd.gaussian_filter(Z, 3 * ss) if l.paint else Z
        Z = Z * (1 - m) + (under + dome) * m
        col = col * (1 - m)[..., None] + rgb(l.color) * m[..., None]
        bare = bare * (1 - m) + (1. if l.paint else 0.) * m
        A = np.maximum(A, m)
    brush = nd.gaussian_filter1d(rng.standard_normal(shp), 26 * ss, axis=1); brush = nd.gaussian_filter(brush, (ss * 1.8, 0)); brush /= brush.std()
    Zt = Z + hs * relief * ss * (.35 + .65 * bare) + noise(shp, 13 * ss, rng) * .55 * ss * relief + brush * .03 * ss * relief
    Zt = nd.gaussian_filter(Zt, .7 * ss)
    gy, gx = np.gradient(Zt); n = np.sqrt(gx ** 2 + gy ** 2 + 1)
    light = np.array([-.52, -.62, .59]); lit = (-gx * light[0] - gy * light[1] + light[2]) / n
    ao = np.clip((nd.gaussian_filter(Zt, 7 * ss) - Zt) / (9 * ss), 0, .35)
    shade = np.clip(.50 + .85 * np.clip(lit, 0, 1.2), .3, 1.5) * (1 - ao)
    # thin paint: newsprint shows in patches, more along torn edges
    thin = smooth(.9, 1.9, noise(shp, 30 * ss, rng) + tone * .55 + edge * .5) * wear * bare
    paper = rgb('#e9dcc0') * (1 - .78 * ink[..., None])
    c = col * (1 + .07 * tone * bare + .01 * brush + .05 * noise(shp, 40 * ss, rng))[..., None]
    c = c * (1 - (.2 * ink * bare)[..., None])
    c = c * (1 - thin[..., None]) + (paper * .78 + col * .22) * thin[..., None]
    c = c + (edge * bare * .07)[..., None]
    c = c * shade[..., None] * np.array([1.03, 1., .95])
    c = c + (np.clip(lit, 0, 1) ** 26 * .10)[..., None]
    c = np.clip(c * (1 - dark), 0, 1)
    if shadow:
        s = nd.gaussian_filter(nd.shift(A, (5 * ss, 3 * ss), order=1), 3.4 * ss) * .42
        a = A + s * (1 - A); c = c * (A / np.maximum(a, 1e-4))[..., None] + rgb('#1a1420') * ((a - A) / np.maximum(a, 1e-4))[..., None]; A = a
    out = np.dstack([c, A]); im = Image.fromarray((np.clip(out, 0, 1) * 255).astype('uint8'), 'RGBA')
    return im.resize((w, h), Image.LANCZOS)

def texture(n=400, seed=77, strip=64):
    """Bump and newsprint data for masks made on the phone (js/papier.js). Left half: slope x, slope y, tone.
    Right half: ink, thin paint, lumpiness of the outline. 128 is zero."""
    rng = np.random.default_rng(seed); s = 2; shp = (n * s, n * s)
    hs, tone, ink, edge = strips(shp, strip * s, rng)
    z = nd.gaussian_filter(hs * 1.6 * s + noise(shp, 13 * s, rng) * .55 * s * 1.6, .7 * s); gy, gx = np.gradient(z)
    thin = smooth(.9, 1.9, noise(shp, 30 * s, rng) + tone * .55 + edge * .5)
    lump = noise(shp, 24 * s, rng) * .8 + noise(shp, 7 * s, rng) * .3
    def half(*c): return Image.fromarray((np.clip(np.dstack(c), 0, 1) * 255).astype('uint8')).resize((n, n), Image.LANCZOS)
    o = Image.new('RGB', (n * 2, n)); o.paste(half(.5 + gx / 4, .5 + gy / 4, .5 + tone / 2), (0, 0)); o.paste(half(ink, thin, .5 + lump / 6), (n, 0)); return o
