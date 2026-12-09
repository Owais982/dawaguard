import json, sys
sys.path.insert(0, '.')
from shop_prices import *
ref = json.load(open('../web/medicines.json', encoding='utf-8'))['items']
def find_ref(target):
    t = target.lower()
    for x in ref:
        if x['n'].lower().startswith(t): return x['id']
    for x in ref:
        if t in x['n'].lower(): return x['id']
    raise SystemExit(f'no ref for {target}')
keys = sorted(BRAND_TO_GENERIC, key=len, reverse=True)
def match(name):
    n = name.lower() + ' '
    for k in keys:
        if n.startswith(k): return find_ref(BRAND_TO_GENERIC[k])
    return None
rows = []
for n, p, reg, slug in DVAGO: rows.append(dict(shop='DVAGO', name=n, price=p, regular=reg, url=DV + slug, stock=None))
for n, p, st, h in MERI: rows.append(dict(shop='MeriPharmacy', name=n, price=float(p), regular=None, url=(MP + h) if h else 'https://meripharmacy.pk/collections/mental-health-wellness', stock=st))
for n, p in DWATSON: rows.append(dict(shop='D. Watson', name=n, price=p, regular=None, url=DW_PAGES.get(n, DW_URL), stock=True if n in DW_PAGES else None))
for r in rows: r['g'] = match(r['name'])
# user-supplied online listing dataset (undated): link a brand to the reference by its exact brand name
import re as _re
from listing_dataset import load as _load, SHOP as _LS, NOTE as _LN
_sq = lambda s: _re.sub(r'[^a-z0-9]', '', (s or '').lower())
_by_brand = {_sq(b_): x['id'] for x in ref for b_ in x.get('b', [])}
_lrows, _lstats = _load()
for r in _lrows:
    full, first = _sq(r['brand']), _sq(r['brand'].split(' ')[0])
    r['g'] = _by_brand.get(full) or _by_brand.get(first)
rows += _lrows
out = dict(checked=CHECKED, note="Prices copied from the shops' public listing pages on the date shown. Shop prices change often; confirm on the shop's site. Being listed in a shop does not confirm a product is registered or genuine.",
           shops={'DVAGO': 'https://www.dvago.pk/', 'MeriPharmacy': 'https://meripharmacy.pk/', 'D. Watson': 'https://dwatson.pk/'}, undated_note=_LN, items=rows)
json.dump(out, open('../web/shop_prices.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(Counter(r['shop'] for r in rows), 'total', len(rows), '| matched to reference', sum(1 for r in rows if r['g']))
