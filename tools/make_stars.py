"""HYG v4.1 catalogue -> stars.bin. Float32 per star: unit direction x,y,z (J2000 equatorial), magnitude, linear r,g,b, distance in parsecs (0 = unknown).
Usage: python make_stars.py hygdata_v41.csv <assets folder>"""
import csv, sys, numpy as np
rows = [r for r in csv.DictReader(open(sys.argv[1])) if r['id'] != '0' and float(r['mag']) <= 7.0]
def colour(bv):            # colour index -> temperature (Ballesteros 2012) -> blackbody -> linear sRGB
    bv = min(max(bv, -.35), 2.0); T = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62))
    l = np.arange(380, 781, 5.); B = l ** -5. / (np.exp(1.4388e7 / (l * T)) - 1)
    g = lambda m, a, b: np.exp(-.5 * ((l - m) / np.where(l < m, a, b)) ** 2)     # Wyman 2013 CIE fit
    X = (B * (1.056 * g(599.8, 37.9, 31) + .362 * g(442, 16, 26.7) - .065 * g(501.1, 20.4, 26.2))).sum()
    Y = (B * (.821 * g(568.8, 46.9, 40.5) + .286 * g(530.9, 16.3, 31.1))).sum()
    Z = (B * (1.217 * g(437, 11.8, 36) + .681 * g(459, 26, 13.8))).sum()
    c = np.array([3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z])
    c = np.clip(c, 0, None); return c / c.max()
o = []
for r in rows:
    ra, de = float(r['ra']) * np.pi / 12, np.radians(float(r['dec'])); d = float(r['dist'])
    o.append([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de), float(r['mag']), *colour(float(r['ci'] or .6)), 0 if d >= 100000 else d])
np.array(o, '<f4').tofile(sys.argv[2] + '/stars.bin'); print(len(o), 'stars')
