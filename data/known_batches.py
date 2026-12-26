"""Batch numbers from genuine packs, recorded by the DawaGuard team exactly as supplied.

The first entries were bought on a doctor's prescription from a registered pharmacy (2026-12-03) and are
stored as given: name, price and batch unchanged, with no DRAP cross-check.
For matching a scan, the brand is the name without the bracketed part and strength, e.g.
"Augmentine (co-amoxiclav) 625mg" -> brand "Augmentine", strength "625mg".
Batches DRAP flags as fake/recalled go in alerts.py instead.
"""
import re
SOURCE = "Bought on a doctor's prescription from a registered pharmacy"
SOURCE2 = "Used on a doctor's prescription, bought from a verified pharmacy"
SOURCE3 = "Bought from a verified, licensed pharmacy"   # batch '' = not on the photo given; the pack is still recorded
ITEMS = [  # name as given,                         price as given, batch,     added        (source: SOURCE unless given)
    ('surbex Z',                                    '440',          '68225XV', '2026-12-03'),
    ('motilium 10mg',                               'not known',    'BA0211',  '2026-12-03'),
    ('ARIPIP 15mg',                                 '669',          'R22AE',   '2026-12-03'),
    ('Augmentine (co-amoxiclav) 625mg',             '653.64',       '792P',    '2026-12-03'),
    ('KEMPRO 5mg',                                  '651',          '1421',    '2026-12-03'),
    ('INDERAL (propranolol HCI) 10mg',              '173.81',       '268D076', '2026-12-03'),
    ('entamizole (diloxanide furoate/ mteronidazole) 500mg/400mg', '280', '872624XV', '2026-12-04', SOURCE2),
    ('collagen (collagen type 1 & 3)',              '1650',         'NCG244',  '2026-12-04', SOURCE2),
    ('maxzoom',                                     '1800',         'MX097',   '2026-12-04', SOURCE2),
    ('vitamax women',                               '1890',         'VMW305',  '2026-12-04', SOURCE2),
    ('polyfax 20m',                                 '223.57',       '9R8E',    '2026-12-04', SOURCE2),
    ('ginkgo focus',                                '1150',         'GKF032',  '2026-12-04', SOURCE2),
    ('Ebak (ebastine) 10mg',                        'not known',    '',        '2026-12-26', SOURCE3),
    ('Myteka (montelukast) 10mg',                   '554',          '160872',  '2026-12-26', SOURCE3),
    ('Cosome syrup',                                '138',          '44940',   '2026-12-26', SOURCE3),
    ('surbex Z',                                    '510',          '872470XV', '2026-12-26', SOURCE3),
    ('Nogerd (itopride HCl) 50mg',                  '299',          '4498',    '2026-12-26', SOURCE3),
    ('Kestine (ebastine) 10mg',                     'not known',    '',        '2026-12-26', SOURCE3),
    ('D-Save (cholecalciferol) injection',          'not known',    '',        '2026-12-26', SOURCE3),   # 5mg/ml, 1 ampoule; box stamped "PTCL USE ONLY NOT FOR SALE"
]

def split(name):
    U = r'(?:mg|mcg|g|ml|iu)'
    m = re.search(rf'\d+(?:\.\d+)?\s*{U}?(?:\s*/\s*\d+(?:\.\d+)?\s*{U}?)+(?=\s|$)|\d+(?:\.\d+)?\s*{U}\b', name, re.I)
    strength = re.sub(r'\s+', '', m.group(0)).lower() if m else None
    brand = re.sub(r'\(.*?\)', ' ', name)
    if m: brand = brand.replace(m.group(0), ' ')
    return re.sub(r'\s+', ' ', brand).strip(), strength

def dataset():
    items = []
    for name, price, batch, added, *src in ITEMS:
        brand, strength = split(name)
        brand = re.sub(r'\s+(syrup|tablets?|capsules?|injection)$', '', brand, flags=re.I)
        items.append(dict(name=name, brand=brand, strength=strength, price=price, batch=batch, added=added, source=src[0] if src else SOURCE))
    return {'source': SOURCE, 'items': items,
            'note': 'A match means the batch was seen on a genuine pack. Counterfeiters can copy batch numbers.'}

if __name__ == '__main__':
    for x in dataset()['items']: print(x['name'], '|', x['brand'], '|', x['strength'], '|', x['batch'], '|', x['price'])