"""10 Dec 2026, less is more: no rack in the parent's tail, and the run ends when the new body has its own arm
(no trip to the tray for a holder, no tile set, no seat pockets in the flank). A post process on tailcopy.json."""
import json
T = json.load(open('tailcopy.json'))
T['parframe'] = [b for b in T['parframe'] if not (b['g'] == 'box' and b['c'][2] > 0.1)]           # the four posts and two rails go
keys = [s['key'] for s in T['stages']]; cut = keys.index('turnNew'); last = T['stages'][cut - 1]
T['stages'] = T['stages'][:cut]; T['fr'] = T['fr'][:last['i1'] + 1]
T['fseat']['items'] = [b for b in T['fseat']['items'] if b['m'] != 'seat']
for pid in ('H', 'TS'):
    if pid in T['order']: T['order'].remove(pid)
    T['parts'].pop(pid, None)
    for f in T['fr']: f['parts'].pop(pid, None)
drop = ('tile', 'Tile', 'pocket', 'takes a holder', 'holder from the tray', 'rack')
T['checks'] = [c for c in T['checks'] if not any(w in c['name'] for w in drop)]
T['notes'] = ["10 Dec 2026, simplified: the rack in the parent's tail is gone, and the run ends when the new body has its own arm; the holder pick and the tile set are left out."] + [n for n in T['notes'] if not any(w in n for w in ('tile set', 'Tile set'))]
T['text']['handover'] = T['text']['handover'].split(' The new body turns to the tray')[0]
json.dump(T, open('tailcopy.json', 'w'), separators=(',', ':'))
print(len(T['stages']), len(T['fr']), [s['key'] for s in T['stages'][-3:]], len(T['parframe']), len(T['checks']))
