import json, re, sys, datetime
sys.path.insert(0, '.')
from meds_a import A; from meds_b import B; from meds_c import C; from meds_d import D, H
STORE = "Store below 30°C in a dry place away from sunlight, in the original pack, out of children's reach."
FRIDGE = "Keep unopened in the fridge (2–8°C), never frozen; in-use pens/vials as the leaflet says."
fridge_words = ("Insulin", "Erythropoietin", "Latanoprost", "Semaglutide")
items, seen, problems = [], set(), []
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60]
for row in A + B + C + D:
    if len(row) != 10: problems.append(('len', row[0], len(row))); continue
    n, c, b, u, h, s, w, a, rx, fl = row
    if rx not in ('yes', 'no', 'varies'): problems.append(('rx', n, rx))
    key = n.lower()
    if key in seen: problems.append(('dup', n)); continue
    seen.add(key)
    st = FRIDGE if n.startswith(fridge_words) else STORE
    items.append(dict(id=slug(n), n=n, c=c, b=sorted(set(b), key=b.index), u=u, h=h, s=s, w=w, a=a, st=st, rx=rx, who=('who' in fl), hosp=False))
for n, c, u in H:
    if n.lower() in seen: problems.append(('dup', n)); continue
    seen.add(n.lower())
    items.append(dict(id=slug(n), n=n, c=c, b=[], u=u, h="Given or prescribed by a doctor, usually in a hospital or specialist clinic.", s=[], w=[], a=[], st="Stored and handled by the hospital or pharmacy.", rx="yes", who=True, hosp=True))
ids = [i['id'] for i in items]
assert len(ids) == len(set(ids)), [x for x in ids if ids.count(x) > 1]
out = dict(
  title="DawaGuard medicine reference",
  generated=datetime.date.today().isoformat(),
  sources=[
    {"name": "WHO Model List of Essential Medicines, 24th list (2025)", "url": "https://www.who.int/groups/expert-committee-on-selection-and-use-of-essential-medicines/essential-medicines-lists", "licence": "CC BY-NC-SA 3.0 IGO"},
    {"name": "Medicines commonly sold in Pakistan (DawaGuard list; brand names as commonly marketed)", "url": None}],
  note="Patient information was written with AI assistance from standard references and has not yet been reviewed by a pharmacist. It is not DRAP data and does not show registration.",
  items=items)
json.dump(out, open('../web/medicines.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
full = [i for i in items if not i['hosp']]
print('problems:', problems)
print(f"total {len(items)} | full monographs {len(full)} | hospital/specialist {len(items)-len(full)} | on WHO list {sum(i['who'] for i in items)} | brand names {sum(len(i['b']) for i in items)}")
import os; print('size KB', os.path.getsize('../web/medicines.json')//1024)
