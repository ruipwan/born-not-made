cd /home/claude/born-not-made/simulator/whole && node check.mjs . > /tmp/chk.txt 2>&1; python3 - <<'P'
import json,re
b=json.load(open('/home/claude/born-not-made/simulator/whole/checks.json'))
for g in b['groups']:
    for y in g['items']:
        if y['k'] in('ok','no'): print(y['k'], y['text'][:260])
t=open('/tmp/chk.txt').read()
i=t.find('"pairs"')
if i>0: print(re.sub(r'\s+',' ',t[i:i+1800]))
j=t.find('"unreach"'); print(re.sub(r'\s+',' ',t[j:j+500]))
P
