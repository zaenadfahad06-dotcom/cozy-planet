"""Clearest recent Sentinel-2 scenes for a wide area around ACM -> scenes.json. Usage: python pick_scenes.py <output json>"""
import sys, json, re, urllib.request, mgrs, numpy as np
from concurrent.futures import ThreadPoolExecutor
LON, LAT, H = 48.099609, 29.167495, 2.6; B = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'; m = mgrs.MGRS()
tiles = sorted({m.toMGRS(la, lo, MGRSPrecision=0) for la in np.arange(LAT - H, LAT + H + .01, .2) for lo in np.arange(LON - H, LON + H + .01, .2)})
get = lambda u: urllib.request.urlopen(u, timeout=20).read().decode()
tiles = [t.replace('R', 'S', 1) if t.endswith(('A', 'R')) and t[-1] == ('A' if t[1] == '8' else 'R') else t for t in tiles]  # the row at 32 N is filed under band S
def pick(t):
    best = []
    for mo in ('2026/12', '2026/11', '2026/10'):
        p = f'sentinel-s2-l2a-cogs/{int(t[:-3])}/{t[-3]}/{t[-2:]}/{mo}/'
        try:
            for s in re.findall(r'<Prefix>([^<]+_L2A)/</Prefix>', get(f'{B}?list-type=2&delimiter=/&prefix={p}')):
                j = json.loads(get(f'{B}{s}/{s.split("/")[-1]}.json')).get('properties', {}); cc = j.get('eo:cloud_cover', 100); nd = j.get('s2:nodata_pixel_percentage', 0); best.append((cc * 2 + nd, cc, nd, s))
        except Exception as e: print(t, mo, repr(e)[:80])
        if best and min(best)[1] < 1 and min(best)[2] < 5: break
    best.sort(); return t, [b[3] for b in best[:3]], best[0][:3] if best else None
r = list(ThreadPoolExecutor(24).map(pick, tiles)); [print(x[0], x[2]) for x in r]; json.dump([x[1] for x in r], open(sys.argv[1], 'w'))
