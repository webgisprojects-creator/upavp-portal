"""Cut a UTM orthophoto (GeoTIFF + .tfw sheets) into web-map tiles for the portal's satellite view.

    python make_ortho_tiles.py <folder with *.tif and *.tfw> <empty output folder> [--epsg 32644]

Writes <out>/{z}/{x}/{y}.webp (Web Mercator, XYZ) from the finest zoom down to 13, transparent outside the imagery, and
<out>/ortho.json with the coverage. The finest tiles are sampled from the originals; each coarser zoom is made from the four
tiles below it. Needs numpy, pillow, pyproj.
"""
import argparse, glob, json, math, os, sys, time
from functools import lru_cache
import numpy as np
from PIL import Image
from pyproj import Transformer

Image.MAX_IMAGE_PIXELS = None
HALF = 20037508.342789244
MAX_ZOOM, MIN_ZOOM, SIZE, QUALITY = 20, 13, 256, 82

parser = argparse.ArgumentParser()
parser.add_argument('source'); parser.add_argument('out'); parser.add_argument('--epsg', type=int, default=32644)
args = parser.parse_args()

sheets = []  # (left, top, right, bottom, pixel size, path)
for tif in sorted(glob.glob(os.path.join(args.source, '*.tif'))):
    a, d, b, e, c, f = [float(v) for v in open(tif[:-4] + '.tfw').read().split()]
    assert d == 0 and b == 0 and abs(a + e) < 1e-9, 'rotated or non-square pixels are not supported: ' + tif
    with Image.open(tif) as im:
        w, h = im.size
    left, top = c - a / 2, f + a / 2
    sheets.append((left, top, left + a * w, top - a * h, a, tif))
assert sheets, 'no images found'
LEFT, RIGHT = min(s[0] for s in sheets), max(s[2] for s in sheets)
TOP, BOTTOM = max(s[1] for s in sheets), min(s[3] for s in sheets)

to_utm = Transformer.from_crs(3857, args.epsg, always_xy=True)
to_merc = Transformer.from_crs(args.epsg, 3857, always_xy=True)
to_ll = Transformer.from_crs(args.epsg, 4326, always_xy=True)

@lru_cache(maxsize=6)
def pixels(path):
    with Image.open(path) as im:
        return np.asarray(im.convert('RGB'))

def tile_bounds(z, x, y):
    span = 2 * HALF / 2 ** z
    return -HALF + x * span, HALF - (y + 1) * span, -HALF + (x + 1) * span, HALF - y * span

def render(z, x, y):
    """One finest-zoom tile, sampled bilinearly from the sheets (two samples per axis against aliasing)."""
    minx, miny, maxx, maxy = tile_bounds(z, x, y)
    n = SIZE * 2
    grid = 17  # exact projection on a coarse grid, interpolated in between: error far below a pixel over one tile
    gx, gy = np.meshgrid(np.linspace(minx, maxx, grid), np.linspace(maxy, miny, grid))
    ux, uy = to_utm.transform(gx, gy)
    t = ((np.arange(n) + 0.5) / n) * (grid - 1)
    i = np.minimum(t.astype(int), grid - 2); f = t - i
    def interpolate(values):
        top = values[i][:, i] * (1 - f)[None, :] + values[i][:, i + 1] * f[None, :]
        bottom = values[i + 1][:, i] * (1 - f)[None, :] + values[i + 1][:, i + 1] * f[None, :]
        return top * (1 - f)[:, None] + bottom * f[:, None]
    X, Y = interpolate(ux), interpolate(uy)
    out = np.zeros((n, n, 3), np.float32); have = np.zeros((n, n), bool)
    for left, top, right, bottom, res, path in sheets:
        inside = (X >= left) & (X < right) & (Y > bottom) & (Y <= top) & ~have
        if not inside.any():
            continue
        src = pixels(path); h, w = src.shape[:2]
        col = np.clip((X[inside] - left) / res - 0.5, 0, w - 1.001); row = np.clip((top - Y[inside]) / res - 0.5, 0, h - 1.001)
        c0, r0 = col.astype(int), row.astype(int); dc, dr = (col - c0)[:, None], (row - r0)[:, None]
        out[inside] = (src[r0, c0] * (1 - dc) * (1 - dr) + src[r0, c0 + 1] * dc * (1 - dr) +
                       src[r0 + 1, c0] * (1 - dc) * dr + src[r0 + 1, c0 + 1] * dc * dr)
        have |= inside
    if not have.any():
        return None
    rgba = np.dstack([out, have.astype(np.float32) * 255]).round().astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA').resize((SIZE, SIZE), Image.BOX)

def save(image, z, x, y):
    folder = os.path.join(args.out, str(z), str(x)); os.makedirs(folder, exist_ok=True)
    if image.getextrema()[3][0] == 255:
        image = image.convert('RGB')
    image.save(os.path.join(folder, f'{y}.webp'), quality=QUALITY, method=4)

# tile range of the imagery, from points along its outline
ex = np.linspace(LEFT, RIGHT, 50); ey = np.linspace(BOTTOM, TOP, 50)
mx, my = to_merc.transform(np.concatenate([ex, ex, np.full(50, LEFT), np.full(50, RIGHT)]), np.concatenate([np.full(50, TOP), np.full(50, BOTTOM), ey, ey]))
span = 2 * HALF / 2 ** MAX_ZOOM
xs = range(int((mx.min() + HALF) // span), int((mx.max() + HALF) // span) + 1)
ys = range(int((HALF - my.max()) // span), int((HALF - my.min()) // span) + 1)
started = time.time()
made = set()
block = 24  # neighbouring tiles together, so the few sheets in memory are reused
for by in range(ys.start, ys.stop, block):
    for bx in range(xs.start, xs.stop, block):
        for y in range(by, min(by + block, ys.stop)):
            for x in range(bx, min(bx + block, xs.stop)):
                image = render(MAX_ZOOM, x, y)
                if image is not None:
                    save(image, MAX_ZOOM, x, y); made.add((x, y))
    print(f'zoom {MAX_ZOOM}: row {by - ys.start + 1}/{len(ys)}, {len(made)} tiles, {time.time() - started:.0f} s', flush=True)
total = len(made)
for z in range(MAX_ZOOM - 1, MIN_ZOOM - 1, -1):
    parents = {(x // 2, y // 2) for x, y in made}
    for x, y in parents:
        canvas = Image.new('RGBA', (SIZE * 2, SIZE * 2), (0, 0, 0, 0))
        for dx in (0, 1):
            for dy in (0, 1):
                child = os.path.join(args.out, str(z + 1), str(2 * x + dx), f'{2 * y + dy}.webp')
                if os.path.exists(child):
                    with Image.open(child) as im:
                        canvas.paste(im.convert('RGBA'), (dx * SIZE, dy * SIZE))
        save(canvas.resize((SIZE, SIZE), Image.LANCZOS), z, x, y)
    made = parents; total += len(parents)
    print(f'zoom {z}: {len(parents)} tiles', flush=True)
west, south = to_ll.transform(LEFT, BOTTOM); east, north = to_ll.transform(RIGHT, TOP)
corners = to_merc.transform([LEFT, RIGHT, RIGHT, LEFT], [BOTTOM, BOTTOM, TOP, TOP])
meta = {'minZoom': MIN_ZOOM, 'maxZoom': MAX_ZOOM, 'tiles': total, 'sourcePixelMetres': sheets[0][4], 'sheets': len(sheets),
        'bounds4326': [round(west, 6), round(south, 6), round(east, 6), round(north, 6)],
        'extent3857': [round(min(corners[0]), 1), round(min(corners[1]), 1), round(max(corners[0]), 1), round(max(corners[1]), 1)]}
json.dump(meta, open(os.path.join(args.out, 'ortho.json'), 'w'), indent=2)
print(json.dumps(meta))
