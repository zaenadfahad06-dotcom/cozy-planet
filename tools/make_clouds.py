"""Real clouds from NOAA GMGSI long-wave infrared mosaics (public domain).
Each pixel is compared with its own warmest recent value at the same hour, so only cloud remains.
Usage: python make_clouds.py <folder of daily .nc files> <assets folder>"""
import sys, glob, h5py, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
fs = sorted(glob.glob(sys.argv[1] + '/*.nc'))
rd = lambda f: h5py.File(f)['data'][0].astype(np.float32)
A = np.stack([rd(f)[::1, ::1] for f in fs]); print(A.shape, np.percentile(A[-1], [1, 25, 50, 75, 99]))
f = h5py.File(fs[-1]); la = f['lat'][:, 2500].astype(float); lo = f['lon'][1500].astype(float); print(fs[-1], la[:2], la[-2:], lo[:2], lo[-2:])
clear = np.sort(A, 0)[2]; clear = gaussian_filter(clear, 3)      # low count = warm = clear sky
now = A[-1]; now[now < 0] = 0
c = np.clip((now - clear - 9) / 85, 0, 1) ** .8
W, H = 4096, 2048
lat = 90 - (np.arange(H) + .5) * 180 / H; lon = -180 + (np.arange(W) + .5) * 360 / W
if la[0] < la[-1]: la = la[::-1]; c = c[::-1]
s = np.argsort(lo); lo = lo[s]; c = c[:, s]
yi = np.interp(-lat, -la, np.arange(len(la))); xi = np.interp(lon, lo, np.arange(len(lo)), period=360)
o = map_coordinates(c, np.meshgrid(yi, xi, indexing='ij'), order=1, mode='wrap')
# The mosaic has a permanent satellite gap over northern Russia. Continue the real cloud from just south of it.
w = np.clip((lon - 20) / 6, 0, 1) * np.clip((104 - lon) / 6, 0, 1); g = 62.; fixed = o.copy()
for r in np.where(lat > g)[0]: fixed[r] = o[np.argmin(abs(lat - (2 * g - lat[r])))] * np.clip(1 - (lat[r] - 74) / 10, .3, 1)
o = o * (1 - w) + fixed * w
# Geostationary satellites do not see the poles (beyond ~72 deg): continue softly from the edge.
edge = 70.5
for sgn in (1, -1):
    rows = np.where(sgn * lat > edge)[0]; ref = np.argmin(abs(lat - sgn * edge))
    for r in rows:
        d = abs(r - ref); src = min(max(ref + sgn * d, 0), H - 1)      # mirror real cloud across the edge
        o[r] = o[src] * np.clip(1 - (abs(lat[r]) - 78) / 10, .25, 1) if sgn < 0 else o[r] * w + (1 - w) * o[src] * np.clip(1 - (lat[r] - 78) / 10, .25, 1)
Image.fromarray((o * 255).astype(np.uint8)).save(sys.argv[2] + '/earth_clouds.jpg', quality=88); print('mean cover', o.mean())
