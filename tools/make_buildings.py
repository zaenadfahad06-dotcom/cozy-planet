"""Building outlines around ACM -> buildings.json. [height m, x0,y0,x1,y1,...] in metres east/north of ACM.
Outlines: OpenStreetMap via Overture Maps 2026-12-16.0 (ODbL). Heights are ESTIMATES (the source has none).
The campus itself is not mapped there, so its blocks were traced from the 10 m Sentinel-2 image.
Usage: python make_buildings.py buildings.parquet <assets folder>"""
import sys, json, math, zlib, pyarrow.parquet as pq, shapely.wkb as W
LO, LA = 48.099609, 29.167495; kx, ky = 111320 * math.cos(math.radians(LA)), 110850
def rect(cx, cy, w, h, a=-7):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return [round(v, 1) for x, y in ((-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)) for v in (cx + x*c + y*-s, cy + x*s + y*c)]
R = lambda *a: rect(*a[:4], 8)
out = [[17, -75, -48, 85, -52, 88, 5, 45, 22, -40, 20, -76, 4],
       [18, *R(117, -140, 42, 165)], [18, *R(-270, -162, 46, 162)], [15, *R(-182, -284, 112, 58)], [15, *R(-168, -366, 108, 56)],
       [15, *R(-156, -450, 104, 56)], [15, *R(112, -292, 104, 58)], [15, *R(122, -378, 108, 56)], [15, *R(130, -460, 110, 52)], [9, *R(-88, -262, 18, 108)]]
for b in pq.read_table(sys.argv[1]).to_pylist():
    g = W.loads(b['geometry']); c = g.centroid; x, y = (c.x - LO) * kx, (c.y - LA) * ky
    if math.hypot(x, y + 300) > 1900: continue
    for q in (g.geoms if g.geom_type == 'MultiPolygon' else [g]):
        area = q.area * kx * ky
        if area < 40: continue
        q = q.simplify(4e-6); r = zlib.crc32(b['id'].encode()) % 100 / 100
        h = (b['num_floors'] or 0) * 3.4 or (9 + 5 * r if area < 700 else 12 + 8 * r)
        if b['subtype'] == 'outbuilding': h = 4
        out.append([round(h, 1)] + [round(v, 1) for p in list(q.exterior.coords)[:-1] for v in ((p[0] - LO) * kx, (p[1] - LA) * ky)])
json.dump(out, open(sys.argv[2] + '/buildings.json', 'w'), separators=(',', ':')); print(len(out), 'buildings')
