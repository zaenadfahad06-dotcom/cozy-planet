"""Turns the original NASA files into tablet-sized textures.
Usage: python make_space_textures.py <folder with originals> <assets folder>"""
import sys, numpy as np, tifffile, OpenEXR
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1], sys.argv[2]
save = lambda a, n, q=88: Image.fromarray(a).save(f'{out}/{n}', quality=q, subsampling=0, optimize=True)

# Moon colour: NASA SVS CGI Moon Kit (LROC WAC). 16-bit sRGB -> 8-bit.
m = tifffile.imread(f'{src}/moon4k.bin'); print('moon', m.shape, m.dtype, m.max())
save((m[..., :3] / 65535 * 255 + .5).astype(np.uint8), 'moon_color.jpg')

# Moon relief: LOLA elevation (half-metres above 1727.4 km) -> tangent-space normal map.
h = tifffile.imread(f'{src}/ldem16.tif').astype(np.float32) * .5
h = np.asarray(Image.fromarray(h).resize((4096, 2048), Image.LANCZOS)); print('relief m', h.min(), h.max())
R = 1737400.; H, W = h.shape
lat = (0.5 - (np.arange(H) + .5) / H) * np.pi
dx = 2 * np.pi * R * np.maximum(np.cos(lat), .02)[:, None] / W; dy = np.pi * R / H
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * dx); gy = -np.gradient(h, axis=0) / dy
n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
save(((n * .5 + .5) * 255 + .5).astype(np.uint8), 'moon_normal.jpg', 90)

# Milky Way band: NASA SVS Deep Star Maps 2020 (from Gaia DR2). HDR -> gamma-encoded 8-bit.
f = OpenEXR.File(f'{src}/mw4k.exr').channels(); k = list(f); print('mw', k)
a = f[k[0]].pixels if len(k) == 1 else np.dstack([f[c].pixels for c in 'RGB'])
a = np.asarray(a, np.float32)[..., :3]; print('mw range', np.percentile(a, [1, 50, 90, 99, 99.9, 100]))
a = np.clip(a / np.percentile(a, 99.95), 0, 1) ** (1 / 2.2)
save((a * 255 + .5).astype(np.uint8), 'milkyway.jpg', 86)

# Night lights: NASA Black Marble 2016
Image.open(f'{src}/bm1.jpg').convert('RGB').resize((2048, 1024), Image.LANCZOS).save(f'{out}/earth_night.jpg', quality=88)
# Earth by day: Blue Marble Next Generation, December. Global map + sharp cut-out around Kuwait.
e = Image.open(f'{src}/earth216dec.jpg').convert('RGB')
e.resize((4096, 2048), Image.LANCZOS).save(f'{out}/earth_day.jpg', quality=88)
lon, lat0, half = 48.099609, 29.167495, 10
px = lambda lo, la: ((lo + 180) * 60, (90 - la) * 60)
x0, y0 = px(lon - half, lat0 + half); x1, y1 = px(lon + half, lat0 - half)
e.transform((1536, 1536), Image.EXTENT, (x0, y0, x1, y1), Image.BICUBIC).save(f'{out}/kuwait_region.jpg', quality=88)
