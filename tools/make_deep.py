"""Turns the original planet, nebula and galaxy images into the textures of stages 4 to 8.
Usage: python make_deep.py <folder with originals> <hygdata_v41.csv> <assets folder> <planets|nebulae|galaxies|stars>"""
import sys, os, csv, json, numpy as np, cv2
os.environ['OPENCV_IO_MAX_IMAGE_PIXELS'] = str(2 ** 33)
from scipy import ndimage as nd
from numpy import pi
src, hyg, out, what = sys.argv[1:5]; out += '/deep'; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(7)
def load(n, k=1): return cv2.imread(f'{src}/{n}.jpg', {1: 1, 2: cv2.IMREAD_REDUCED_COLOR_2, 4: cv2.IMREAD_REDUCED_COLOR_4, 8: cv2.IMREAD_REDUCED_COLOR_8}[k])[..., ::-1].astype(np.float32) / 255
def save(n, a, q=88): cv2.imwrite(f'{out}/{n}.jpg', (np.clip(a, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q]); print(n, a.shape, os.path.getsize(f'{out}/{n}.jpg') // 1024, 'KB')
size = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)

def planets():
    lat = (.5 - (np.arange(1024) + .5) / 1024) * pi; lon = ((np.arange(2048) + .5) / 2048 - .5) * 2 * pi; LO, LA = np.meshgrid(lon, lat)
    a = size(load('mars_5ea8', 4), 2048, 1024); L = lum(a); L = np.where(L > .55, .55 + (L - .55) * .35, L)[..., None]; ice = np.clip((np.abs(LA) - 1.22) / .1, 0, 1)[..., None] * np.clip((L - .45) / .15, 0, 1); a = a * .3 + L * np.array([1.45, .92, .56]) * .7; save('mars', a * (1 - ice) + np.array([.93, .90, .87]) * ice)     # the Viking colours are uneven, so they are drawn towards Mars's average colour
    j = size(load('PIA07782'), 2048, 1024); save('jupiter', j)
    # Mercury: NASA's colours are strongly enhanced, so keep only the relief and brightness, with its real grey-brown tint
    m = size(load('PIA17386'), 2048, 1024); g = lum(m); ok = nd.binary_erosion(g > .02, iterations=4); row = np.array([np.median(g[i][ok[i]]) if ok[i].sum() > 300 else np.nan for i in range(1024)])
    a = np.where(ok, g, 0); w = ok.astype(np.float32); B = nd.gaussian_filter(a, 40, mode=('nearest', 'wrap')) / np.maximum(nd.gaussian_filter(w, 40, mode=('nearest', 'wrap')), 1e-3)
    n = rng.normal(size=(1024, 2048)); n = nd.gaussian_filter(n, 3, mode=('nearest', 'wrap')); n /= n.std(); W = nd.gaussian_filter(w, 6); g = g * W + (B * (1 + .06 * n)) * (1 - W); g = .46 + (g - np.nanmedian(row)) * .85
    polar = np.clip((np.abs(LA) - 1.15) / .3, 0, 1); g = g * (1 - polar * .7) + .46 * polar * .7
    save('mercury', g[..., None] * np.array([1.03, 1., .95]))
    # A photographed globe -> map. Sides that were not in the picture continue as a mirror image.
    # B and roll (which way the axis leans) are found by asking that clouds run along lines of latitude.
    def globe(a, cx, cy, r, limb, l0, l1, B0):
        def sample(lo, la, B, roll):
            x, y, z = np.cos(la) * np.sin(lo), np.sin(la) * np.cos(B) - np.cos(la) * np.cos(lo) * np.sin(B), np.sin(la) * np.sin(B) + np.cos(la) * np.cos(lo) * np.cos(B); c, q = np.cos(roll), np.sin(roll); X, Y = x * c - y * q, x * q + y * c
            return cv2.remap(a, (cx + X * r).astype(np.float32), (cy - Y * r).astype(np.float32), cv2.INTER_LINEAR) / np.maximum(z, .2)[..., None] ** limb, z
        lo, la = np.meshgrid(np.linspace(l0, l1, 60), np.linspace(-1, 1, 90)); best = (9e9,)
        for B in np.radians(B0):
            for roll in np.radians(np.arange(-40, 41, 2.5)):
                o, z = sample(lo, la, B, roll); L = lum(o); ok = z > .35; m = np.where(ok, L, np.nan); e = np.nanmean(np.nanstd(m - np.nanmean(m, 0), 1)) / np.nanstd(np.nanmean(m, 1) + 1e-9) ** .5; best = min(best, (e, B, roll))
        print('   axis', np.degrees(best[1:])); t = np.abs(((LO + pi) / (2 * pi) * 2) % 2 - 1); lo = l0 + (l1 - l0) * (t * t * (3 - 2 * t) * .4 + t * .6); o, z = sample(lo, LA, *best[1:])
        ok = (z > .3) & (nd.minimum_filter(lum(o), 25) > .45 * np.median(lum(o)[z > .5])); far = np.clip(nd.gaussian_filter(1. - nd.binary_erosion(ok, iterations=30, border_value=1), 14) * 1.3, 0, 1); row = (o * ok[..., None]).sum(1) / np.maximum(ok.sum(1), 1)[:, None]; good = ok.sum(1) > 60; g = np.arange(1024); row = np.stack([np.interp(g, g[good], row[good, k]) for k in range(3)], 1)
        return o * (1 - far[..., None]) + row[:, None] * far[..., None]
    def even(a, s=170): L = lum(a); B = nd.gaussian_filter(L, (s, s), mode=('nearest', 'wrap')); return a * (np.median(L) / np.maximum(B, .05))[..., None]
    v = load('PIA23791'); L = lum(v[:, :1080]); ys, xs = np.where(nd.binary_opening((L > .12) & (L < .999), iterations=4)); cx, cy, r = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, (ys.max() - ys.min()) / 2; print('venus', cx, cy, r, xs.min(), xs.max())
    o = even(globe(v, xs.min() + r, cy, r * .985, .1, -1.15, .45, np.arange(-15, 16, 5)), 90); save('venus', np.clip(o / np.percentile(o, 99) * .93, 0, 1) ** 1.25)
    n = load('PIA01492'); L = lum(n); ys, xs = np.where(L > .14); r = (np.percentile(ys, 99.9) - np.percentile(ys, .1)) / 2; cx, cy = np.percentile(xs, .1) + r, (np.percentile(ys, 99.9) + np.percentile(ys, .1)) / 2; print('neptune', cx, cy, r)
    o = even(globe(n, cx, cy, r * .985, .35, -.95, .95, np.arange(-34, -9, 4)), 120); L = lum(o); o = o * .32 + (L / np.median(L))[..., None] * np.array([.42, .60, .76]) * .68; save('neptune', o)   # Voyager pictures were made bluer than the eye would see (Irwin et al. 2024)
    u = load('PIA18182'); c = u[700:1000, 700:1000].mean((0, 1)); print('uranus', c); n = nd.gaussian_filter1d(rng.normal(size=1024), 14); n /= n.std(); base = np.array([.68, .84, .87]) * .55 + c * .45
    save('uranus', (base * (1 + .012 * n + .05 * np.clip(LA[:, 0] - .5, 0, 1))[:, None])[:, None, :].repeat(512, 1))
    # Saturn: bands from the middle of the globe in Cassini's natural-colour portrait
    s = load('PIA11141'); L = lum(s); col = L[:, 1100:3500]; H = s.shape[0]; m = s[:, 2330:2440].mean(1); ys = np.where(lum(m) > .1)[0]; print('saturn globe rows', ys.min(), ys.max())
    y0, y1 = ys.min(), ys.max(); yy = np.linspace(1, -1, y1 - y0 + 1); la = np.arcsin(np.clip(yy, -1, 1)); mu = np.sqrt(np.maximum(1 - yy * yy, .02)); p = m[y0:y1 + 1] / mu[:, None] ** .45
    d = np.abs(np.gradient(nd.gaussian_filter1d(lum(p), 1))); keep = (np.abs(la) < 1.2) & ~((la > -.24) & (la < .36)); P = np.stack([np.interp(lat, la[::-1][keep[::-1]], nd.gaussian_filter1d(p[:, k], 3)[::-1][keep[::-1]]) for k in range(3)], 1)
    n = nd.gaussian_filter(rng.normal(size=(1024, 1024)), (2.2, 60), mode=('nearest', 'wrap')); n /= n.std(); P = P / np.percentile(P, 99) * .92; P = P * .5 + lum(P)[:, None] * np.array([1.12, .99, .74]) * .5; save('saturn', P[:, None, :] * (1 + .010 * n)[..., None])
    # Rings, lit side, natural colour: scan converted to distance from Saturn's centre (74,000 to 141,000 km)
    r = load('PIA11142'); r = r[r.shape[0] // 2 - 6:r.shape[0] // 2 + 6].mean(0); X = np.arange(len(r)) * 1400 / len(r); km = np.linspace(74000, 141000, 2048)
    px = np.interp(km, [74000, 74658, 91975, 117570, 122050, 133589, 136770, 140180, 141000], [124, 130, 440, 938, 980, 1222, 1277, 1343, 1360]); R = np.stack([np.interp(px, X, nd.gaussian_filter1d(r[:, k], 3)) for k in range(3)], 1)
    L = lum(R); al = np.clip(L * 1.25, 0, 1) ** .8; rgba = np.dstack([np.clip(R / np.maximum(L, .05)[:, None] * np.maximum(L, .3)[:, None], 0, 1)[None, :, ::-1], al[None]]).repeat(4, 0); cv2.imwrite(f'{out}/rings.png', (rgba * 255).astype(np.uint8)); print('rings ok')

# name: file, field of view (arcmin), centre RA/Dec (deg), angle of north (degrees left of vertical), distance (light-years)
NEB = {
    'orion': ('m42', 29.97, 29.97, 83.7905, -5.4140, 0.0), 'carina': ('noao0136a', 79.95, 132.38, 161.3326, -60.4767, 1.0), 'lagoon': ('noao-m8-burrell-schmidt', 66.63, 64.94, 270.9531, -24.3424, 1.9),
    'eagle': ('noao-04086', 38.82, 39.76, 274.7458, -13.8304, 89.8), 'helix': ('noao0307a', 26.64, 26.64, 337.4159, -20.8388, .4), 'bubble': ('noao0702a', 35.76, 36.26, 350.1748, 61.2798, -179.8),
    'ring': ('GSFC_20171208_Archive_e001464', None, None, 283.3963, 33.0292, None), 'soul': ('PIA13014', None, None, 42.873, 60.411, None),
}
def fill(a, m):
    """Fills masked pixels from their surroundings, coarse to fine, so no hard patches appear."""
    w0 = 1 - m.astype(np.float32); o = cv2.GaussianBlur(a * w0[..., None], (0, 0), 60) / np.maximum(cv2.GaussianBlur(w0, (0, 0), 60), 1e-4)[..., None]
    for q in (26, 12, 6, 3): w = cv2.GaussianBlur(w0, (0, 0), q); b = cv2.GaussianBlur(a * w0[..., None], (0, 0), q) / np.maximum(w, 1e-4)[..., None]; k = np.clip(w / .35, 0, 1)[..., None]; o = b * k + o * (1 - k)
    return o * m[..., None] + a * w0[..., None]
def split(a, big, k0=1.):
    """Separates foreground stars from the soft gas, so the gas can be given depth without streaks."""
    L = a.max(2); H = L.shape[0]; stars = np.zeros_like(L, bool)
    for r, t in [(3, .07), (6, .11), (12, .2)] + ([(22, .34)] if big else []):
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)); top = L - cv2.GaussianBlur(cv2.morphologyEx(L, cv2.MORPH_OPEN, k), (0, 0), r * .5)
        lab, n = nd.label(top > t * k0); 
        if not n: continue
        ob = nd.find_objects(lab); area = nd.sum(np.ones_like(L), lab, np.arange(1, n + 1))
        for i, s in enumerate(ob): h, w = s[0].stop - s[0].start, s[1].stop - s[1].start; \
            stars[s] |= (lab[s] == i + 1) & (max(h, w) < 2.6 * min(h, w) + 3) & (area[i] > .38 * h * w) & (max(h, w) < 5 * r)
    m = cv2.dilate(stars.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); f = fill(a, m)
    near = cv2.dilate(m, np.ones((9, 9), np.uint8))[..., None]; f = f * (1 - near) + cv2.morphologyEx(f, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) * near; soft = cv2.GaussianBlur(f, (0, 0), 1.6); w = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)[..., None]; f = f * (1 - w) + soft * w
    lab, n = nd.label(stars); d = np.maximum(a - f, 0); idx = np.arange(1, n + 1); fl = nd.sum(lum(d), lab, idx); c = np.array(nd.center_of_mass(lum(d) + 1e-6, lab, idx)); col = np.stack([nd.sum(d[..., k], lab, idx) for k in range(3)], 1)
    return f, c, fl, col
def nebulae():
    pts = {}; meta = {}
    for n, (f, fw, fh, ra, de, north) in NEB.items():
        if len(sys.argv) > 5 and n not in sys.argv[5:]: continue      # quick try of a few
        a = load(f, {'orion': 2, 'eagle': 2, 'lagoon': 2, 'helix': 8, 'bubble': 2, 'soul': 2}.get(n, 1)); h, w = a.shape[:2]; k = 1536 / max(h, w); a = size(a, round(w * k), round(h * k)); h, w = a.shape[:2]
        g, c, fl, col = split(a, n in ('bubble', 'lagoon', 'soul'), 1.7 if n == 'eagle' else 1.); L = lum(g); y, x = np.mgrid[0:h, 0:w]
        if n == 'ring':          # size and angle from the bright ring itself: 86 arcsec long, position angle 60 degrees
            m = L > .33; lab, q = nd.label(m); m = lab == 1 + np.argmax(nd.sum(m, lab, range(1, q + 1))); m = nd.binary_fill_holes(m); yy, xx = np.where(m); C = np.cov(np.vstack([xx, -yy])); e, v = np.linalg.eigh(C); ln = 4 * np.sqrt(e[1]); an = np.degrees(np.arctan2(v[1, 1], v[0, 1])); fw = fh = 86 / 60 / ln * w; north = (an - 60 - 90); print('ring', ln, an, fw, north)
        if n == 'soul': fw, north = SOUL; fh = fw * h / w
        bg = np.percentile(cv2.GaussianBlur(g, (0, 0), 8).reshape(-1, 3), {'orion': .5, 'carina': .5, 'soul': 6, 'lagoon': 12, 'bubble': 8, 'eagle': 3}.get(n, 5), axis=0); g = np.clip((g - bg) / (1 - bg), 0, 1)
        X, Y = (x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1; r = np.sqrt(X * X + Y * Y); sq = np.maximum(np.abs(X), np.abs(Y)); no = cv2.resize(rng.normal(size=(9, 9)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * .05 + cv2.resize(rng.normal(size=(28, 28)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * .025
        e = np.clip((1.0 - (.55 * r + .45 * sq) - np.abs(no) * 1.2 + no * .3) / .34, 0, 1); e = e * e * (3 - 2 * e); e *= np.clip((1 - sq) / .06, 0, 1); keep = np.clip((L - .2) / .5, 0, 1) * np.clip((1 - sq) / .25, 0, 1); e = np.maximum(e, keep * e ** .5)
        save(n, g * e[..., None], 87)
        o = np.argsort(-fl)[:900]; o = [i for i in o if fl[i] > .15]; s = [[round(float((c[i, 1] + .5) / w * 2 - 1), 4), round(float(1 - (c[i, 0] + .5) / h * 2), 4), round(float(fl[i]), 2)] + [int(v) for v in np.clip(col[i] / max(col[i].max(), 1e-6) * 255, 0, 255)] for i in o if e[int(c[i, 0]), int(c[i, 1])] > .05]
        meta[n] = dict(ra=ra, dec=de, w=round(fw, 2), h=round(fh, 2), north=round(north, 1)); pts[n] = s; print('   stars', len(s), meta[n])
    old = json.load(open(f'{out}/nebulae.json')) if os.path.exists(f'{out}/nebulae.json') else {'place': {}, 'stars': {}}; json.dump({'place': old['place'] | meta, 'stars': old['stars'] | pts}, open(f'{out}/nebulae.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{out}/nebulae.json') // 1024, 'KB')

def cloud(img, n, half, thick, seed):
    """Points of light scattered with the brightness and colours of the picture. x, y, z in units of half a picture width."""
    L = lum(img); d = np.maximum(L - cv2.GaussianBlur(L, (0, 0), 6), 0) ** 1.0 * 3 + .25 * L ** 1.5; d[L < .03] = 0; p = (d / d.sum()).ravel(); i = np.random.default_rng(seed).choice(p.size, n, p=p); h, w = L.shape; y, x = np.divmod(i, w); r = np.random.default_rng(seed + 1)
    return (x + r.random(n)) / w * 2 - 1, 1 - (y + r.random(n)) / h * 2, img.reshape(-1, 3)[i], r
def far_stars(a):         # Milky Way stars in front of Andromeda: only the sharp, isolated points
    L = a.max(2); top = L - cv2.morphologyEx(L, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))); h, w = L.shape; y, x = np.mgrid[0:h, 0:w]; R = np.hypot((x / w - .5) / .2, (y / h - .5) / .3); m = cv2.dilate((top > np.where(R < 1, .3, .10)).astype(np.uint8), np.ones((5, 5), np.uint8)); m[R < .3] = 0
    f = cv2.inpaint((a * 255).astype(np.uint8), m, 4, cv2.INPAINT_TELEA).astype(np.float32) / 255; return f
def galaxies():
    g = size(load('PIA10748', 2), 2048, 2048); y, x = np.mgrid[0:2048, 0:2048]; r = np.hypot(x - 1023.5, y - 1023.5) / 1024; g = np.clip((g - .012) / .988, 0, 1) * np.clip((1 - r) / .12, 0, 1)[..., None]; save('milkyway_disc', g, 86)
    x, y, c, q = cloud(size(g, 1024, 1024), 70000, 1, 0, 3); z = q.normal(size=len(x)) * .0045 * (1 + 3 * np.exp(-(np.hypot(x, y) / .1) ** 2)); pack('milkyway_points', x, y, z, c)
    a = load('noao-m31lgs_ubvIha', 8); print('m31', a.shape); h, w = a.shape[:2]; k = 2048 / w; a = size(a, 2048, round(h * k)); f = far_stars(a); h, w = f.shape[:2]
    y, x = np.mgrid[0:h, 0:w]; bg = np.percentile(cv2.GaussianBlur(f, (0, 0), 6)[h // 5:-h // 5, w // 8:-w // 8].reshape(-1, 3), 8, axis=0); f = np.clip((f - bg) / (1 - bg), 0, 1); X, Y = (x + .5) / w * 2 - 1, ((y + .5) / h * 2 - 1); e = np.clip((1 - np.sqrt((X / .92) ** 2 + (Y / .74) ** 2)) / .3, 0, 1); e = e * e * (3 - 2 * e)
    f = f ** .85; cy, cx = np.unravel_index(np.argmax(cv2.GaussianBlur(lum(f), (0, 0), 9)), (h, w)); rr = np.hypot((x - cx), (y - cy) / .78) / (w / 2); edge = np.linspace(0, .30, 65); prof = np.array([[np.percentile(f[..., k][(rr >= edge[i]) & (rr < edge[i + 1] + .002)], 22) for k in range(3)] for i in range(64)]); prof = nd.gaussian_filter1d(prof, 1.2, axis=0) * np.clip((1 - np.arange(64) / 63) / .5, 0, 1)[:, None]; prof = np.minimum.accumulate(prof, 0) * .85
    B = np.stack([np.interp(rr, (edge[1:] + edge[:-1]) / 2, prof[:, k], right=0) for k in range(3)], 2); f = np.clip(f - B * .12, 0, 1); json.dump({'centre': [round(cx / w * 2 - 1, 4), round(1 - cy / h * 2, 4)], 'reach': .30, 'flat': .78, 'bulge': [round(float(v), 4) for v in prof.ravel()]}, open(f'{out}/andromeda.json', 'w'), separators=(',', ':'))
    save('andromeda', f * e[..., None], 90); print('bg', bg)
def pack(n, x, y, z, c):
    b = np.zeros(len(x), [('p', '<i2', 4), ('c', 'u1', 4)]); b['p'][:, 0], b['p'][:, 1], b['p'][:, 2] = x * 32000, y * 32000, z * 32000; b['c'][:, :3] = np.clip(c / np.maximum(c.max(1, keepdims=True), .02) * 255, 0, 255); b['c'][:, 3] = np.clip(lum(c.astype(np.float32)) * 255, 0, 255); b.tofile(f'{out}/{n}.bin'); print(n, len(x), b.nbytes // 1024, 'KB')
def stars():
    rows = [r for r in csv.DictReader(open(hyg)) if r['id'] != '0']; keep = []; names = []
    for r in rows:
        d, m = float(r['dist']), float(r['mag']); far = d >= 100000
        if far and m > 7: continue
        if not far and m > 9.6 and float(r['absmag']) > 6: continue               # faint dwarfs that never become visible on this flight
        ra, de = float(r['ra']) * pi / 12, np.radians(float(r['dec'])); D = 1e6 if far else d; u = np.array([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)])
        if r['proper'] and m < 6.5: names.append([len(keep), r['proper'], r['spect'], m, 0 if far else round(d * 3.26156, 1), round(float(r['absmag']), 2)])
        keep.append((*(u * D), m - 5 * np.log10(D / 10), min(max(float(r['ci'] or .6), -.35), 2.)))
    k = np.array(keep); b = np.zeros(len(k), [('p', '<f4', 3), ('m', '<i2'), ('c', '<i2')]); b['p'] = k[:, :3]; b['m'] = np.round(k[:, 3] * 1000).clip(-32000, 32000); b['c'] = np.round(k[:, 4] * 1000); b.tofile(f'{out}/stars3d.bin'); json.dump(names, open(f'{out}/star_names.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(k), 'stars', b.nbytes // 1024, 'KB', len(names), 'names', k[:, 3].min())
SOUL = (171.6, 114.5)      # solved from W3, AFGL 4029, Maffei 1 and Maffei 2 in the wider WISE picture PIA13112
if __name__ == '__main__': {'planets': planets, 'nebulae': nebulae, 'galaxies': galaxies, 'stars': stars}[what]()
