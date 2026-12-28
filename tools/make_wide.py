"""Sentinel-2 true colour for 500 km around ACM (250 m detail), colour-matched to NASA Blue Marble -> kuwait_wide.jpg.
Usage: python make_wide.py <assets folder> (scenes from pick_scenes.py are listed in wide_scenes.json)"""
import sys, os, json, numpy as np, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from concurrent.futures import ThreadPoolExecutor
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_TIMEOUT='25', GDAL_HTTP_MAX_RETRY='2')
out = sys.argv[1]; LON, LAT, H, n = 48.099609, 29.167495, 2.6, 2048; B = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def rd(s):
    try:
        with rasterio.open(B + s + '/TCI.tif', OVERVIEW_LEVEL=3) as d, WarpedVRT(d, crs='EPSG:4326', transform=from_bounds(LON - H, LAT - H, LON + H, LAT + H, n, n), width=n, height=n, resampling=Resampling.bilinear) as v: return v.read()
    except Exception as e: print(s, repr(e)[:90]); return None
S = json.load(open(os.path.join(os.path.dirname(__file__), 'wide_scenes.json')))
lin = lambda a: (a / 255.) ** 2.2
reg = Image.open(out + '/kuwait_region.jpg'); N = reg.size[0]; k = N / 20; c = N / 2
bm = lin(np.asarray(reg.transform((n, n), Image.EXTENT, (c - H * k, c - H * k, c + H * k, c + H * k), Image.BICUBIC)).astype(float)); land = bm[..., 2] < 1.6 * bm[..., 0]
acc = np.zeros((n, n, 3)); wt = np.zeros((n, n))
def add(im):               # bring each scene to Blue Marble's colours first, then feather the overlaps so no edge shows
    ok = im.min(0) > 0; y, x = np.where(ok)
    if len(y) < 50: return
    b = (slice(y.min(), y.max() + 1), slice(x.min(), x.max() + 1)); a = lin(im[:, b[0], b[1]].transpose(1, 2, 0).astype(float)); o = ok[b]; m = o & land[b]; m = m if m.sum() > 400 else o
    a *= np.clip(bm[b][m].mean(0) / (a[m].mean(0) + 1e-4), .3, 2.5); w = np.clip(distance_transform_edt(np.pad(o, 1))[1:-1, 1:-1] / 30, 0, 1) ** 2 + 1e-6; w = w * o; acc[b] += a * w[..., None]; wt[b] += w
for k in range(3):
    for im in ThreadPoolExecutor(12).map(rd, [t[k] for t in S if len(t) > k]):
        if im is not None and (k == 0 or ((wt == 0) & (im.min(0) > 0)).sum() > 200): add(im)
    print('missing after', k + 1, (wt == 0).mean(), flush=True)
hole = wt == 0; a = acc / np.maximum(wt, 1e-9)[..., None]; w = gaussian_filter((~hole).astype(float), 40)
q = np.dstack([gaussian_filter(bm[..., i] * ~hole, 40) / (gaussian_filter(a[..., i] * ~hole, 40) + .003 * w + 1e-6) for i in range(3)]); x = a * np.clip(q, .3, 2.5)
soft = np.clip(gaussian_filter(hole.astype(float), 2) * 2, 0, 1)[..., None]; x = x * (1 - soft) + bm * soft
sea = gaussian_filter((bm[..., 2] > 2.2 * bm[..., 0]).astype(float), 7); sea = np.clip((sea - .75) / .25, 0, 1)[..., None]; x = x * (1 - sea) + bm * sea   # open water: scenes differ day to day, so keep Blue Marble there
Image.fromarray((np.clip(x, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(out + '/kuwait_wide.jpg', quality=86)
