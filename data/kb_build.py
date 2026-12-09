"""Medicine knowledge-base documents (detailed guides) for the chatbot and search page.

Each guide is a text file in data/kb/ plus an entry in META below. The text is kept exactly as supplied.
Output: web/data/kb.json  {docs: [{id, title, brands, generics, author, date, text}]}
"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
META = {
    'rigix-10mg-cetirizine': dict(title='Rigix 10mg (Cetirizine)', brands=['Rigix'], generics=['Cetirizine'], author='@Nabia', date='2026-12-04'),
    'calpol-500mg-paracetamol': dict(title='Calpol 500mg (Paracetamol)', brands=['Calpol'], generics=[], author='@Nabia', date='2026-12-04'),
    'pharmedic-paracetamol-500mg': dict(title='Pharmedic Paracetamol 500mg', brands=['Pharmedic + Paracetamol'], generics=[], author='@Nabia', date='2026-12-04'),
    'risek-40mg-omeprazole': dict(title='Risek 40mg (Omeprazole)', brands=['Risek 40'], generics=[], author='@Nabia', date='2026-12-04'),
    'brufen-200mg-ibuprofen': dict(title='Brufen 200mg (Ibuprofen)', brands=['Brufen 200'], generics=[], author='@Nabia', date='2026-12-04'),
    'motilium-10mg-domperidone': dict(title='Motilium 10mg (Domperidone)', brands=['Motilium'], generics=[], author='@Nabia', date='2026-12-04'),
    'azm-250mg-acetazolamide': dict(title='AZM 250mg (Acetazolamide)', brands=['AZM 250'], generics=['Acetazolamide'], author='@Nabia', date='2026-12-04'),
    'gravinate-50mg-dimenhydrinate': dict(title='Gravinate 50mg (Dimenhydrinate)', brands=['Gravinate'], generics=['Dimenhydrinate'], author='@Nabia', date='2026-12-04'),
    'zestril-10mg-lisinopril': dict(title='Zestril 10mg (Lisinopril)', brands=['Zestril'], generics=['Lisinopril'], author='@Nabia', date='2026-12-04'),
    'rivotril-2mg-clonazepam': dict(title='Rivotril 2mg (Clonazepam)', brands=['Rivotril'], generics=['Clonazepam'], author='@Nabia', date='2026-12-04'),
    'nuberol-forte-paracetamol-orphenadrine': dict(title='Nuberol Forte (Paracetamol + Orphenadrine)', brands=['Nuberol Forte'], generics=['Paracetamol + Orphenadrine'], author='@Nabia', date='2026-12-04'),
    'bepsar-50mg-losartan': dict(title='Bepsar (Bepser) 50mg (Losartan Potassium)', brands=['Bepsar', 'Bepser'], generics=['Losartan'], author='@Nabia', date='2026-12-04'),
    'dicloran-50mg-diclofenac': dict(title='Dicloran 50mg (Diclofenac Sodium)', brands=['Dicloran'], generics=['Diclofenac'], author='@Nabia', date='2026-12-04'),
    'nimesil-100mg-nimesulide': dict(title='Nimesil 100mg (Nimesulide)', brands=['Nimesil', 'Nimsel', 'Nimusil', 'Mesulid', 'Nims 100'], generics=['Nimesulide'], author='@Nabia', date='2026-12-04'),
    'ponstan-250mg-mefenamic-acid': dict(title='Ponstan 250mg (Mefenamic Acid)', brands=['Ponstan'], generics=['Mefenamic'], author='@Nabia', date='2026-12-04'),
    'panadol-extra-paracetamol-caffeine': dict(title='Panadol Extra (Paracetamol + Caffeine)', brands=['Panadol Extra'], generics=['Paracetamol + Caffeine'], author='@Nabia', date='2026-12-04'),
}

def dataset():
    docs = []
    for f in sorted(os.listdir(os.path.join(HERE, 'kb'))):
        if not f.endswith('.txt'): continue
        i = f[:-4]; m = META.get(i)
        if not m: raise SystemExit(f'kb/{f}: add an entry for "{i}" to META in kb_build.py')
        docs.append({'id': i, **m, 'text': open(os.path.join(HERE, 'kb', f), encoding='utf-8').read().strip()})
    return {'docs': docs}

if __name__ == '__main__':
    for d in dataset()['docs']: print(d['id'], len(d['text']), 'chars')
