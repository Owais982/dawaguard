"""Turn drap_list.py rows into DawaGuard's DRAP product + price records (used by build_all.py).

    python3 drap_build.py      # prints a check report

Each product (one per Reg. No.) gets: brand (as listed), base (brand without form/strength, for scan matching),
generic_salt (ingredient names), composition (formula as listed), strength, dosage_form, manufacturer.
Each price row: reg_no, pack_size, mrp_pkr, effective_from (2021-06), source.
"""
import re
from drap_list import C, ROWS, SOURCE, AS_OF, SUPPLIED

FORMS = [  # (words in name/formula, form) – first match wins, checked against the brand name first
    (r'evohaler|inhaler', 'Inhaler'), (r'respirator solution|nebuli', 'Respirator solution'),
    (r'infusion|intravenous|\biv\b|i\.v', 'Infusion / IV'), (r'injection|\binj\b|vial|amp\b', 'Injection'),
    (r'implant', 'Implant'), (r'eye ointment', 'Eye ointment'), (r'emulgel|\bgel\b', 'Gel'), (r'cream', 'Cream'),
    (r'ointment', 'Ointment'), (r'lotion', 'Lotion'), (r'drops', 'Drops'), (r'sachet|scahet|\bors\b|osmolarity', 'Sachet'),
    (r'effervesent|effervescent', 'Effervescent tablet'), (r'suspension|\bsusp\b', 'Suspension'), (r'syrup|expectorant|liquid', 'Syrup'),
    (r'capsule|\bcap\b', 'Capsule'), (r'caplet|tablet|\btab\b|reditab', 'Tablet'),
]
FORM_WORDS = r'\b(tablets?|tab|capsules?|cap|caplets|syrup|suspension|susp|injection|inj|infusion|intravenous|drops|cream|ointment|lotion|sachet|scahet|evohaler|emulgel|implants?|effervesent|liquid|i\.v|iv|eye|sr\.?|reditab|retard|sine inserter|powder for solution for intravenous injection)\b'
AMT = r'\d+(?:\.\d+)?\s*(?:mg|mcg|µg|gm|g|ml|iu|%)(?:\s*/\s*(?:\d+(?:\.\d+)?\s*)?(?:ml|gm|g|vial|capsule))?(?:\s*w/[wv])?'
STOP = set('each tablet tablets capsule contains contain film coated film-coated enteric-coated enteric delayed relese release pellets of vial amp '
           'reconstituted ml bottle infusion sachet in an orange flavored syrup base the and with bp b.p usp ip jp specs specification specifications '
           'as per innovator’s innovators suitably buffered for buffer qs to water injection ml mg crystalline powder equivalent eq eq.to e.q '
           'dehydrate w/w w/v vit cola lemon mango orange'.split())
SALT = set('hydrochloride hcl hci 2hcl dihydrochloride besylate maleate sulphate sulfate potassium mesylate trihydrate dihydrate monohydrate '
           'sesquihydrate phosphate phosphates calcium magnesium sodium bisulfate hemihydrate lactate'.split())
KEEP_SALT = {'sodium chloride', 'potassium chloride', 'calcium carbonate', 'sodium bicarbonate', 'potassium bicarbonate', 'sodium alginate',
             'sodium citrate', 'calcium lactate gluconate', 'trisodium citrate dihydrate', 'betamethasone sodium phosphate', 'betamethasone valerate',
             'diclofenac sodium', 'diclofenac diethylamine', 'naproxen sodium', 'thyroxine sodium', 'losartan potassium', 'codeine phosphate'}
FIX = {  # spelling fixes for ingredient names as printed in the source
    'pheneramine': 'pheniramine', 'esomperazole': 'esomeprazole', 'orphenadine': 'orphenadrine', 'diclofenic': 'diclofenac',
    'valerare': 'valerate', 'levonorgestril': 'levonorgestrel', 'tenovofir': 'tenofovir', 'disproxil': 'disoproxil', 'sitaglipti': 'sitagliptin',
    'amoxycillin': 'amoxicillin', 'gentamincin': 'gentamicin', 'guaiphenesin': 'guaifenesin', 'trisoiudm': 'trisodium', 'trihdrate': 'trihydrate',
    'ossien': 'ossein', 'mecobalamine': 'mecobalamin', 'acetyl salicylic acid': 'aspirin', 'acetylsalicylic acid': 'aspirin',
}
OVERRIDE = {  # Reg. No. -> generic_salt, where the source formula is cut short or names no ingredient
    '102348': 'Oral Rehydration Salts (low osmolarity)', '88203': 'Oral Rehydration Salts (low osmolarity)', '45416': 'Oral Rehydration Salts (low osmolarity)',
    '80782': 'Oral Rehydration Salts (low osmolarity)', '80783': 'Oral Rehydration Salts (low osmolarity)',
    '64834': 'Dextrose + Sodium Chloride', '92642': 'Sertaconazole', '70854': 'Ossein Mineral Complex + Vitamin D', '55948': 'Ossein Mineral Complex + Vitamin D',
    '93539': 'Amlodipine + Valsartan + Hydrochlorothiazide', '93540': 'Amlodipine + Valsartan + Hydrochlorothiazide', '94602': 'Amlodipine + Valsartan + Hydrochlorothiazide',
    '90993': 'Sitagliptin + Metformin', '90991': 'Sitagliptin + Metformin', '90992': 'Sitagliptin + Metformin',
    '89120': 'Calcium Lactate Gluconate + Calcium Carbonate + Vitamin C + Cholecalciferol + Pyridoxine', '89121': 'Calcium Lactate Gluconate + Calcium Carbonate + Vitamin C + Cholecalciferol + Pyridoxine',
    '89122': 'Calcium Lactate Gluconate + Calcium Carbonate + Vitamin C + Cholecalciferol + Pyridoxine', '84750': 'Calcium Lactate Gluconate + Calcium Carbonate + Vitamin C + Cholecalciferol + Pyridoxine',
    '84642': 'Calcium Lactate Gluconate + Calcium Carbonate + Vitamin C', '18529': 'Phloroglucinol + Trimethylphloroglucinol', '18530': 'Phloroglucinol + Trimethylphloroglucinol',
    '23362': 'Diclofenac Sodium + Misoprostol', '97070': 'Paracetamol (extended release)', '20175': 'Gliclazide', '13350': 'Salbutamol',
}

def tidy(s):
    s = re.sub(r'[…]+|\.{2,}|-{2,}|=', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def fix_words(s):
    low = s.lower()
    for a, b in FIX.items(): low = re.sub(r'\b' + re.escape(a) + r'\b', b, low)
    return low

def ingredient(piece):
    p = fix_words(piece)
    p = re.sub(r'\((?:as|usp|ip|jp|bp|suitably|innovator|vit|ma\b)[^)]*\)?', ' ', p)   # (as trihydrate), (USP Specification), cut-off "(Ma..."
    p = p.replace('(', ' ').replace(')', ' ')
    p = re.sub(r'.*\b(?:eq\.?|equivalent|e\.q)\s*(?:\.|to)\s*', '', p) if re.search(r'\b(eq\.?|equivalent|e\.q)\s*(\.|to)', p) else p
    words = [w.strip('.,:;-') for w in re.split(r'[\s:]+', p)]
    words = [w for w in words if w and w not in STOP and not re.match(r'^[\d./%-]', w)]
    if not words: return ''
    name = ' '.join(words)
    if name in KEEP_SALT: return name
    for k in sorted(KEEP_SALT, key=len, reverse=True):
        if name.startswith(k): return k
    core = [words[0]] + [w for w in words[1:] if w not in SALT]
    return ' '.join(core)

def generic(reg, formula):
    if reg in OVERRIDE: return OVERRIDE[reg]
    f = tidy(re.sub(r'\.\.\.$', '', formula))
    f = re.sub(r'^.*?\bcontains?\s*[:.\-]*\s*(?:-\s*)?', '', f, flags=re.I) if re.search(r'\bcontains?\b', f, re.I) else f
    f = re.sub(r'\bhcl\s*\+', 'HCl +', f, flags=re.I)
    f = re.sub(r'\s\d+(?:\.\d+)?\s*[a-z]?$', '', f)            # amount cut short at the end ("125m")
    pieces = re.split(AMT + r'|[+,;&]|\band\b|/', f, flags=re.I)
    out = []
    for pc in pieces:
        n = ingredient(pc)
        if n and len(n) > 2 and n not in out and not re.match(r'^(per|of|base|each)$', n): out.append(n)
    out = [o for o in out if not re.search(r'flavou?red|syrup base|specification', o)]
    return ' + '.join(w.title().replace('Hcl', 'HCl') for w in out) or tidy(formula).title()

SLASH = r'(\d+(?:\.\d+)?\s*(?:mg|mcg)\s*/\s*\d+(?:\.\d+)?\s*(?:mg|mcg)|\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?){1,2}\s*(?:mg|mcg|iu)\b)'
def strength(brand, formula):
    m = re.search(SLASH, brand, re.I) or re.search(SLASH, formula, re.I)
    if m: return re.sub(r'\s+', '', m.group(1)).lower()
    m = re.search(r'(\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?){1,2}\s*(?:mg|mcg|g|gm|iu)?(?:/\d*ml)?|\d+(?:\.\d+)?\s*(?:mg|mcg|g|gm|iu|%)(?:\s*/\s*\d*\s*ml)?(?:\s*\+\s*\d+(?:\.\d+)?\s*(?:mg|mcg|g)?)?)', brand, re.I)
    if m: return re.sub(r'\s+', '', m.group(1)).lower().replace('gm', 'g')
    f = re.sub(r'^.*?\bcontains?\b[:.\-\s]*', '', tidy(formula), flags=re.I)
    amts = re.findall(AMT, f, re.I)
    return '+'.join(re.sub(r'\s+', '', a).lower() for a in amts[:3]) or None

FORM_OVERRIDE = {'26977': 'Tablet (modified release)', '59974': 'Tablet (modified release)', '67066': 'Suspension', '36227': 'Tablet'}
BASE_OVERRIDE = {'89120': 'CaC-1000 Plus', '89121': 'CaC-1000 Plus', '89122': 'CaC-1000 Plus', '84750': 'CaC-1000 Plus', '84642': 'CaC-1000', '64834': 'Macsol N/3'}
def form(brand, formula):
    if re.search(r'\bxr\b', brand, re.I): return 'Tablet (extended release)'
    for src in (brand, formula):
        for pat, name in FORMS:
            if re.search(pat, src, re.I): return name
    return None

def base(brand):
    b = re.sub(r'\(.*?\)', ' ', brand)
    b = re.sub(AMT, ' ', b, flags=re.I)
    b = re.sub(r'\b\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)*\s*(?:mg|mcg|g|iu)?\b', ' ', b, flags=re.I)
    b = re.sub(FORM_WORDS, ' ', b, flags=re.I)
    b = re.sub(r'[/.]', ' ', b)
    b = re.sub(r'\s*-\s*$|^\s*-\s*', '', re.sub(r'\s+', ' ', b).strip())
    return re.sub(r'\s+-\s+', '-', b).strip(' -+') or brand

def build():
    meds, prices, seen_p = {}, [], set()
    rows = [r.split('|') for r in ROWS.strip().splitlines() if r.strip()]
    for reg, co, brand, formula, pack, mrp in rows:
        reg = reg.strip(); brand = tidy(brand.replace('Table|', 'Tablet'))
        cur = meds.get(reg)
        if not cur or len(formula) > len(cur['composition']):
            meds[reg] = {'reg_no': reg, 'brand': brand if not cur else cur['brand'], 'base': base(brand if not cur else cur['brand']),
                         'generic_salt': generic(reg, formula), 'composition': tidy(formula),
                         'strength': strength(brand if not cur else cur['brand'], formula), 'dosage_form': FORM_OVERRIDE.get(reg) or form(brand, formula),
                         'manufacturer': C[co], 'licence_no': None, 'category': None, 'is_essential': False}
        pk = tidy(pack).replace('`', "'").replace('’', "'")
        key = (reg, re.sub(r'[^a-z0-9]', '', pk.lower()).replace('s', ''))
        if mrp.strip() and key not in seen_p:
            seen_p.add(key)
            prices.append({'reg_no': reg, 'pack_size': pk, 'mrp_pkr': float(mrp), 'effective_from': AS_OF})
    for m in meds.values():
        if m['reg_no'] in BASE_OVERRIDE: m['base'] = BASE_OVERRIDE[m['reg_no']]
    # ingredient names cut short in the source ("Esomeprazo", "Eso") -> the full name used by other products
    full = {i for m in meds.values() for i in m['generic_salt'].split(' + ')}
    for m in meds.values():
        cut = lambda i: [f for f in full if len(f) > len(i) and f.lower().startswith(i.lower()) and f[len(i)].isalpha()]
        parts = [max(cut(i), key=len) if cut(i) else i for i in m['generic_salt'].split(' + ')]
        m['generic_salt'] = ' + '.join(parts)
    return rows, list(meds.values()), prices

def dataset_2021():
    rows, meds, prices = build()
    return {'rows_in_source': len(rows), 'medicines': meds, 'prices': prices}

MIB_FILE = 'sources/medinfobase_prices_2026-11-29.csv'
MIB = {'id': 'mib', 'name': 'MedInfoBase snapshot of DRAP official prices', 'date': '2026-11-29', 'url': 'https://medinfobase.com/price-observatory/data/',
       'credit': 'MedInfoBase and DRAP'}
OLD = {'id': 'drap2021', 'name': 'DRAP maximum retail price list, June 2021', 'date': '2021-06', 'url': None, 'credit': 'Pharmaceutical Prices in Pakistan dataset'}

def load_mib():
    import csv, os
    f = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), MIB_FILE), encoding='utf-8-sig')
    first = f.readline()
    assert first.startswith('# MedInfoBase'), 'unexpected MedInfoBase header'
    return list(csv.DictReader(f))

def packkey(p): return re.sub(r'[^a-z0-9]', '', p.lower().replace('`', "'").replace('’', "'")).replace('s', '')

def dataset():
    """Merged DRAP product + price list in a compact format (see index.html: decodeList)."""
    mib = load_mib()
    old = dataset_2021()
    meds, prices, seen = {}, [], set()
    for x in mib:
        reg = x['drap_registration_no'].strip().lstrip('0') or '0'
        if reg not in meds:
            meds[reg] = dict(reg_no=reg, brand=x['brand'].strip(), base=x['brand'].strip(), generic_salt=x['generic'].strip(), strength=x['strength'].strip() or None,
                             dosage_form=x['dosage_form'].strip() or None, manufacturer=x['company'].strip(), composition=None, src='mib')
        k = (reg, packkey(x['pack_size']))
        if k in seen: continue
        seen.add(k)
        prices.append(dict(reg_no=reg, pack_size=x['pack_size'].strip(), mrp_pkr=float(x['price_pkr']), effective_from=x['effective_from'], src='mib'))
    mib_packs = {}
    for p in prices: mib_packs.setdefault(p['reg_no'], {})[packkey(p['pack_size'])] = p['pack_size']
    merged = added = hist = 0
    for m in old['medicines']:
        if m['reg_no'] in meds: merged += 1; continue
        meds[m['reg_no']] = dict(reg_no=m['reg_no'], brand=m['brand'], base=m['base'], generic_salt=m['generic_salt'], strength=m['strength'],
                                 dosage_form=m['dosage_form'], manufacturer=m['manufacturer'], composition=m['composition'], src='drap2021'); added += 1
    for p in old['prices']:
        packs = mib_packs.get(p['reg_no'])
        if packs is None: prices.append({**p, 'src': 'drap2021'}); continue
        if packkey(p['pack_size']) in packs:               # same pack: keep the 2021 price as price history
            prices.append({**p, 'pack_size': packs[packkey(p['pack_size'])], 'src': 'drap2021'}); hist += 1
    # compact encoding: repeated strings stored once
    tables = {k: sorted({m[k] for m in meds.values() if m[k]}) for k in ('generic_salt', 'manufacturer', 'dosage_form')}
    idx = {k: {v: i for i, v in enumerate(vs)} for k, vs in tables.items()}
    ix = lambda k, v: idx[k][v] if v else -1
    srcs = ['mib', 'drap2021']
    M = [[m['reg_no'], m['brand'], m['base'] if m['base'] != m['brand'] else 0, ix('generic_salt', m['generic_salt']), m['strength'] or '',
          ix('dosage_form', m['dosage_form']), ix('manufacturer', m['manufacturer']), m['composition'] or 0, srcs.index(m['src'])] for m in meds.values()]
    P = [[p['reg_no'], p['pack_size'], p['mrp_pkr'], p['effective_from'], srcs.index(p['src'])] for p in prices]
    return {'format': 2, 'complete': False, 'sources': [MIB, OLD],
            'note': 'DRAP official prices (MedInfoBase snapshot 2026-11-29) plus a DRAP price list of June 2021. Not the full DRAP register: a medicine missing from it may still be registered.',
            'stats': {'mib_rows': len(mib), 'old_rows': old['rows_in_source'], 'products': len(M), 'prices': len(P), 'old_merged_into_mib': merged, 'old_added': added, 'old_prices_as_history': hist},
            'generics': tables['generic_salt'], 'companies': tables['manufacturer'], 'forms': tables['dosage_form'],
            'medicines': M, 'prices': P}

if __name__ == '__main__':
    print(dataset()['stats'])
    d = dataset_2021()
    print(f"{d['rows_in_source']} source rows (2021 list) -> {len(d['medicines'])} products, {len(d['prices'])} prices")
    for m in d['medicines']: print(f"{m['reg_no']:>6} | {m['brand'][:34]:34} | {m['base'][:18]:18} | {m['strength'] or '-':14} | {m['dosage_form'] or '-':12} | {m['generic_salt']}")
