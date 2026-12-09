"""Online-pharmacy price listing supplied by the user on 2026-11-30:
"Pharmaceutical product pricing and availability in Pakistan" (Open Data Pakistan, secondary research).
Columns: Name, Company, Price_before, Discount, Price_After, Pack_Size, Availability. Brands U–Z only, no date,
no Reg. No., usually no strength. Used ONLY as undated shop prices; never as proof of registration.

Cleaning: swapped Pack_Size/Availability columns on "Sold Out" rows fixed, exact duplicates removed,
prices under Rs 5 dropped as errors, empty rows dropped.
"""
import csv, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, 'sources', 'opendata_pk_pricing.csv')
SHOP = 'Online pharmacy (dataset)'
NOTE = 'Pharmaceutical product pricing and availability in Pakistan (Open Data Pakistan dataset). Date unknown; strength often not stated.'

def num(s):
    s = re.sub(r'[^\d.]', '', s or '')
    return float(s) if s else None

def load():
    raw = list(csv.DictReader(open(FILE, encoding='utf-8-sig')))
    seen, rows, stats = set(), [], {'rows': len(raw), 'duplicates': 0, 'swapped': 0, 'bad_price': 0, 'empty': 0}
    for x in raw:
        name = re.sub(r'\s+', ' ', (x['Name'] or '').strip())
        if not name: stats['empty'] += 1; continue
        pack, avail = (x['Pack_Size'] or '').strip(), (x['Availability'] or '').strip()
        if pack in ('Sold Out', 'Available'): pack, avail = avail, pack; stats['swapped'] += 1
        after, before = num(x['Price_After']), num(x['Price_before'])
        if not after or after < 5: stats['bad_price'] += 1; continue
        key = (name.lower(), (x['Company'] or '').strip().lower(), pack.lower(), after)
        if key in seen: stats['duplicates'] += 1; continue
        seen.add(key)
        rows.append(dict(shop=SHOP, name=f'{name} ({pack})' if pack else name, brand=name, company=(x['Company'] or '').strip(),
                         price=after, regular=before if before and before > after else None, url=None,
                         stock=True if avail == 'Available' else False if avail == 'Sold Out' else None, undated=True))
    return rows, stats

if __name__ == '__main__':
    rows, st = load(); print(st, '->', len(rows), 'listings,', len({r['brand'].lower() for r in rows}), 'brands')
