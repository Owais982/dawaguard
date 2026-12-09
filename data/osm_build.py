"""Pharmacy maps from OpenStreetMap exports (one file per city), used by build_all.py.

Input:  data/sources/osm/<city>.json, an Overpass "raw OSM data" JSON export made with `out geom;`
        (see README: "Pharmacy maps" for the ready-made query).
Output: web/data/map-<city>.json:
  city, center [lat,lng], bbox [s,w,n,e], osm_date,
  pharmacies [[lat, lng, name, address, phone, opening_hours]],
  roads      [[class, [lat,lng, lat,lng, ...]]]   class 0 motorway/trunk, 1 primary, 2 secondary, 3 tertiary
  areas      [[name, lat, lng]]                   suburbs / neighbourhoods to pick "where are you"
Data © OpenStreetMap contributors, licensed under the ODbL (credit shown on the map).
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'sources', 'osm')
ROAD_CLASS = {'motorway': 0, 'trunk': 0, 'motorway_link': 0, 'trunk_link': 0, 'primary': 1, 'primary_link': 1,
              'secondary': 2, 'secondary_link': 2, 'tertiary': 3}
TOL = {0: 0.00025, 1: 0.0002, 2: 0.00015, 3: 0.00012}   # simplification tolerance in degrees (~12–25 m)

def simplify(pts, tol):
    """Douglas–Peucker on [(lat,lng)]."""
    if len(pts) < 3: return pts
    (ay, ax), (by, bx) = pts[0], pts[-1]
    dx, dy = bx - ax, by - ay; L = (dx * dx + dy * dy) or 1e-18
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        py, px = pts[i]
        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
        d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
        if d > best: best, idx = d, i
    if best <= tol * tol: return [pts[0], pts[-1]]
    return simplify(pts[:idx + 1], tol)[:-1] + simplify(pts[idx:], tol)

def center(el):
    if el['type'] == 'node': return el['lat'], el['lon']
    g = el.get('geometry') or []
    g = [p for p in g if p]
    if g: return sum(p['lat'] for p in g) / len(g), sum(p['lon'] for p in g) / len(g)
    b = el.get('bounds')
    if b: return (b['minlat'] + b['maxlat']) / 2, (b['minlon'] + b['maxlon']) / 2
    if 'center' in el: return el['center']['lat'], el['center']['lon']
    return None

def address(t):
    if t.get('addr:full'): return t['addr:full']
    parts = [t.get('addr:housenumber'), t.get('addr:street'), t.get('addr:suburb') or t.get('addr:neighbourhood'), t.get('addr:city')]
    return ', '.join(p for p in parts if p) or ''

def city_slug(name): return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')

def build_city(path):
    j = json.load(open(path, encoding='utf-8'))
    els = j.get('elements', [])
    name = os.path.splitext(os.path.basename(path))[0].replace('_', ' ').replace('-', ' ').title()
    ph, seen, roads, areas = [], set(), [], []
    for el in els:
        t = el.get('tags') or {}
        if t.get('amenity') == 'pharmacy' or t.get('healthcare') == 'pharmacy' or t.get('shop') == 'chemist' and 'pharm' in (t.get('name', '') + t.get('description', '')).lower():
            c = center(el)
            if not c: continue
            nm = t.get('name:en') or t.get('name') or t.get('brand') or 'Pharmacy (no name on map)'
            key = (nm.lower(), round(c[0], 4), round(c[1], 4))
            if key in seen: continue
            seen.add(key)
            ph.append([round(c[0], 6), round(c[1], 6), nm, address(t), t.get('phone') or t.get('contact:phone') or '', t.get('opening_hours') or ''])
        elif el['type'] == 'way' and t.get('highway') in ROAD_CLASS and el.get('geometry'):
            cls = ROAD_CLASS[t['highway']]
            pts = simplify([(p['lat'], p['lon']) for p in el['geometry'] if p], TOL[cls])
            roads.append([cls, [round(v, 5) for p in pts for v in p]])
        elif el['type'] == 'node' and t.get('place') in ('suburb', 'neighbourhood', 'quarter', 'town', 'village') and t.get('name'):
            areas.append([t.get('name:en') or t['name'], round(el['lat'], 5), round(el['lon'], 5)])
    pts = [(p[0], p[1]) for p in ph] + [(a[1], a[2]) for a in areas] + [(r[1][i], r[1][i + 1]) for r in roads for i in range(0, len(r[1]), 2)]
    if not pts: raise SystemExit(f'{path}: no pharmacies, roads or areas found. Was it exported as raw OSM data with "out geom"?')
    lats, lngs = [p[0] for p in pts], [p[1] for p in pts]
    # keep the city core: trim outliers (2nd–98th percentile) so one far-away point doesn't shrink the map
    q = lambda v, f: sorted(v)[int(f * (len(v) - 1))]
    bbox = [q(lats, .02), q(lngs, .02), q(lats, .98), q(lngs, .98)]
    roads.sort(key=lambda r: -r[0])          # draw small roads first, big roads on top
    areas = sorted({a[0].lower(): a for a in areas}.values(), key=lambda a: a[0].lower())
    osm_date = (j.get('osm3s') or {}).get('timestamp_osm_base', '')[:10]
    return city_slug(name), {'city': name, 'center': [round((bbox[0] + bbox[2]) / 2, 5), round((bbox[1] + bbox[3]) / 2, 5)], 'bbox': [round(v, 5) for v in bbox],
                             'osm_date': osm_date, 'credit': '© OpenStreetMap contributors (ODbL)', 'pharmacies': ph, 'roads': roads, 'areas': areas}

def build_all():
    if not os.path.isdir(SRC): return []
    out = []
    for f in sorted(os.listdir(SRC)):
        if f.endswith('.json'): out.append(build_city(os.path.join(SRC, f)))
    return out

if __name__ == '__main__':
    for slug, m in build_all():
        print(f"{m['city']}: {len(m['pharmacies'])} pharmacies, {len(m['roads'])} roads, {len(m['areas'])} areas, OSM {m['osm_date']}")
