"""
Rebuild every data file the DawaGuard page uses, split into small per-letter files.

    cd dawaguard/data && python3 build_all.py

Inputs (edit these to add data):
  meds_a.py ... meds_d.py   medicine reference (generic info + Pakistani brands)
  shop_prices.py            online pharmacy price snapshot
  alerts.py                 DRAP fake/recall alerts
  drap_list.py              DRAP products + MRP list (parsed by drap_build.py)
Outputs (publish the whole web/data folder):
  web/data/manifest.json    index: which file holds which letter, counts, sources
  web/data/ref-<x>.json     reference entries whose name/brand/ingredient starts with <x>
  web/data/shop-<x>.json    shop listings whose name or generic starts with <x>
  web/data/alerts.json      DRAP alerts (small, one file)
  web/data/drap-list.json   DRAP products (by Reg. No.) and their MRPs, one file
<x> is a-z, "0" for names starting with a digit, "_" for anything else (e.g. Urdu).
An entry appears in every letter file it can be searched by, so lookups never miss it.
"""
import json, os, re, shutil, subprocess, sys, unicodedata
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'web', 'data')
WEB = os.path.join(HERE, '..', 'web')
sys.path.insert(0, HERE)

def squash(s):
    return re.sub(r'[^a-z0-9؀-ۿ]+', '', unicodedata.normalize('NFC', str(s or '')).lower())

def bucket(s):
    c = squash(s)[:1]
    return c if 'a' <= c <= 'z' else '0' if c.isdigit() else '_'

def ref_keys(x):
    parts = [x['n'], *re.split(r'[()/+,;]|\band\b|\be\.g\.', x['n'], flags=re.I), *x['b']]
    return sorted({k for k in (squash(p) for p in parts) if len(k) >= 3})

def write(name, obj):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))

def data_version():
    """Short hash of every data file: changes whenever any data changes, so browsers fetch fresh copies."""
    import hashlib
    h = hashlib.sha256()
    for f in sorted(os.listdir(OUT)):
        if f.endswith('.json') and f != 'manifest.json':
            h.update(f.encode()); h.update(open(os.path.join(OUT, f), 'rb').read())
    return h.hexdigest()[:12]

def main():
    # 1. regenerate the combined inputs (reuses the existing builders)
    tmp = os.path.join(HERE, 'out'); os.makedirs(tmp, exist_ok=True)
    subprocess.run([sys.executable, 'build.py'], cwd=HERE, check=True)          # -> web/medicines.json
    subprocess.run([sys.executable, 'build_prices.py'], cwd=HERE, check=True)   # -> web/shop_prices.json
    ref = json.load(open(os.path.join(WEB, 'medicines.json'), encoding='utf-8'))
    shop = json.load(open(os.path.join(WEB, 'shop_prices.json'), encoding='utf-8'))
    for f in ('medicines.json', 'shop_prices.json'):      # keep copies out of the published folder
        shutil.move(os.path.join(WEB, f), os.path.join(tmp, f))
    from alerts import A, SRC

    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)

    # 2. reference shards
    by_id = {x['id']: x for x in ref['items']}
    ref_sh = defaultdict(list)
    for x in ref['items']:
        for l in {bucket(k) for k in ref_keys(x)}: ref_sh[l].append(x)
    for l, items in ref_sh.items(): write(f'ref-{l}.json', {'items': items})
    # 2b. small index of every reference medicine by what it treats (Ask AI: "which medicines are used for X?")
    cond = [[x['id'], x['n'], x.get('c', ''), x.get('u', ''), x.get('b', []), x.get('rx', ''), bool(x.get('hosp'))] for x in ref['items']]
    write('conditions.json', {'fields': ['id', 'name', 'category', 'used_for', 'brands', 'prescription', 'hospital_only'], 'items': cond})

    # 3. shop shards (by listing name and by the generic it maps to)
    shop_sh = defaultdict(list)
    for i, r in enumerate(shop['items']):
        r = {**r, 'id': f"s{i}"}
        letters = {bucket(r['name'])}
        if r.get('g') and r['g'] in by_id: letters |= {bucket(k) for k in ref_keys(by_id[r['g']])}
        for l in letters: shop_sh[l].append(r)
    for l, items in shop_sh.items(): write(f'shop-{l}.json', {'items': items})

    # 4. alerts
    write('alerts.json', {'source': 'Drug Regulatory Authority of Pakistan (DRAP) public Rapid and Recall Alerts', 'url': SRC, 'collected': '2026-11-29',
                          'items': [dict(brand=b, product=p, batch=bt, type=ty, alert=no, date=d, maker=m) for b, p, bt, ty, no, d, m in A]})

    # 5. DRAP product + price list (one file: the scanner looks products up by Reg. No.)
    from drap_build import dataset
    drap = dataset()
    write('drap-list.json', drap)

    # 6. pharmacy maps (OpenStreetMap exports in sources/osm/, one per city)
    from osm_build import build_all as build_maps
    maps = []
    for slug, m in build_maps():
        write(f'map-{slug}.json', m)
        maps.append({'slug': slug, 'city': m['city'], 'pharmacies': len(m['pharmacies']), 'osm_date': m['osm_date'], 'file': f'data/map-{slug}.json'})

    # 7. batches seen on genuine packs (small, one file)
    from known_batches import dataset as known_batches
    kb = known_batches()
    write('batches.json', kb)

    # 8. detailed medicine guides (knowledge base for the chatbot)
    from kb_build import dataset as kb_docs
    kbd = kb_docs()
    write('kb.json', kbd)

    # 9. manifest
    write('manifest.json', {
        'version': data_version(),
        'ref': {'count': len(ref['items']), 'note': ref['note'], 'sources': ref['sources'], 'shards': {l: f'data/ref-{l}.json' for l in sorted(ref_sh)}},
        'shop': {'count': len(shop['items']), 'checked': shop['checked'], 'note': shop['note'], 'shops': shop['shops'], 'shards': {l: f'data/shop-{l}.json' for l in sorted(shop_sh)}},
        'alerts': {'count': len(A), 'file': 'data/alerts.json'},
        'conditions': {'count': len(ref['items']), 'file': 'data/conditions.json'},
        'maps': maps,
        'guides': {'count': len(kbd['docs']), 'file': 'data/kb.json', 'index': [{'id': d['id'], 'title': d['title'], 'brands': d['brands'], 'generics': d['generics']} for d in kbd['docs']]},
        'batches': {'count': len(kb['items']), 'file': 'data/batches.json'},
        'drap': {'products': len(drap['medicines']), 'prices': len(drap['prices']), 'sources': drap['sources'], 'file': 'data/drap-list.json'},
    })
    files = sorted(os.listdir(OUT))
    size = sum(os.path.getsize(os.path.join(OUT, f)) for f in files)
    biggest = max(files, key=lambda f: os.path.getsize(os.path.join(OUT, f)))
    print('DRAP list', drap['stats'])
    print(f"reference {len(ref['items'])} in {len(ref_sh)} files | shop {len(shop['items'])} in {len(shop_sh)} files | alerts {len(A)}")
    print(f"{len(files)} files, {size // 1024} KB total, largest {biggest} {os.path.getsize(os.path.join(OUT, biggest)) // 1024} KB")

if __name__ == '__main__':
    main()
