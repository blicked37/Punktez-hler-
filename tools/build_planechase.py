"""Baut data/planechase.json aus den Magic-Daten des Kartenscanners (MTGJSON).
Aufruf: python3 tools/build_planechase.py <Pfad zu kartenscanner-/data>"""
import json, sys, collections
src = sys.argv[1]
o = json.load(open(src + '/magic_oracle.json'))['o']; m = json.load(open(src + '/magic.json'))
sets = m['sets']; names = m['names']
bycard = collections.defaultdict(set)
for p in m['prints']: bycard[p[1]].add(p[0])
cards = []; used = collections.Counter()
for i, x in enumerate(o):
    t = x[4]
    if not (t.startswith('Plane ') or t.startswith('Phenomenon')): continue
    ss = sorted(bycard[i], key=lambda s: sets[s][3])
    if not ss: continue
    codes = [sets[s][0] for s in ss]
    used.update(set(codes))
    cards.append({'en': names[i][0], 'de': names[i][1] if names[i][1] != names[i][0] else '', 'ph': 1 if t.startswith('Phenomenon') else 0,
                  'tEn': t, 'tDe': x[5], 'xEn': x[6], 'xDe': x[7], 'img': x[10] or '', 'imgDe': x[11] or '', 's': codes})
setinfo = {sets[s][0]: [sets[s][1], sets[s][3]] for s in range(len(sets)) if sets[s][0] in used}
json.dump({'sets': setinfo, 'cards': cards}, open('data/planechase.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(cards), 'Karten,', sum(c['ph'] for c in cards), 'Phänomene,', sum(1 for c in cards if c['xDe']), 'mit deutschem Text')
for k, v in sorted(setinfo.items(), key=lambda kv: kv[1][1]): print(' ', k, v, used[k])
