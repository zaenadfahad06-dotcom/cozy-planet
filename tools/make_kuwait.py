"""Copernicus Sentinel-2 true-colour (Nov 2026) around ACM, colour-matched to NASA Blue Marble.
Usage: python make_kuwait.py <assets folder>"""
import sys, numpy as np, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
from PIL import Image
from scipy.ndimage import gaussian_filter
from concurrent.futures import ThreadPoolExecutor
out = sys.argv[1]; LON, LAT = 48.099609, 29.167495
B = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/'
S = ['39/R/TN/2026/11/S2C_39RTN_20261122_0_L2A', '38/R/QT/2026/11/S2C_38RQT_20261115_0_L2A', '39/R/TM/2026/11/S2C_39RTM_20261122_0_L2A', '38/R/QS/2026/11/S2C_38RQS_20261115_0_L2A']
def rd(a):
    s, h, n = a
    t = from_bounds(LON - h, LAT - h, LON + h, LAT + h, n, n)
    with rasterio.open(B + s + '/TCI.tif') as d, WarpedVRT(d, crs='EPSG:4326', transform=t, width=n, height=n, resampling=Resampling.bilinear) as v: return v.read()
def patch(h, n):
    ims = list(ThreadPoolExecutor(4).map(rd, [(s, h, n) for s in S])); r = np.zeros((3, n, n), np.uint8)
    for im in ims: r = np.where((r.max(0) == 0) & (im.max(0) > 0), im, r)
    print(h, 'missing', (r.max(0) == 0).mean()); return r.transpose(1, 2, 0)
lin = lambda a: (a / 255.) ** 2.2
reg = lin(np.asarray(Image.open(out + '/kuwait_region.jpg')).astype(float))
def match(im, h):          # keep Sentinel detail, take large-scale colour from Blue Marble
    n = im.shape[0]; N = reg.shape[0]; k = N / 20; c = N / 2
    bm = np.asarray(Image.fromarray((reg ** (1 / 2.2) * 255).astype(np.uint8)).transform((n, n), Image.EXTENT, (c - h * k, c - h * k, c + h * k, c + h * k), Image.BICUBIC)).astype(float)
    a, b = lin(im.astype(float)), lin(bm); s = n * .06 / (h / .4)
    s = min(s, n * .3); r = np.dstack([gaussian_filter(b[..., i], s) / (gaussian_filter(a[..., i], s) + .004) for i in range(3)])
    r = np.clip(r, .4, 2.2); return a, r
a, r = match(patch(.4, 2048), .4); sv = lambda x, n: Image.fromarray((np.clip(x, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(f'{out}/{n}', quality=88)
sv(a * r, 'kuwait_area.jpg')
i = int(1024 - 2048 * .06 / .8); rr = r[i:2048 - i, i:2048 - i]
b = lin(patch(.06, 1536).astype(float)); rr = np.dstack([np.asarray(Image.fromarray(rr[..., j].astype(np.float32)).resize((1536, 1536), Image.BICUBIC)) for j in range(3)])
sv(b * rr, 'kuwait_city.jpg')
