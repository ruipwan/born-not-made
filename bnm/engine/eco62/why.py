import sys,json;sys.argv=['x',sys.argv[1]]
src=open('/tmp/eco/gate.py').read().split("print('foot to skin")[0];exec(src)
H=json.load(open(f'hits_{k}.json'));idx={round(o['t'],2):i for i,o in enumerate(G)}
import itertools
seen=collections.Counter()
for h in H:
    o=G[idx[h[0]]];seen[h[2]]+=1
    if seen[h[2]]>int(8): continue
    q,e=at(k,h[0]);F=ARMF.fk(q)[6];tp=F@np.array([0,0,Lt+.035*e,1]);pt=hit.box(.0002,.0002,.0002)
    dd=[(round(hit.dist(pt,hit.trans(*tp),SK['head'],hit.trans(x[1],x[2],0,x[3]),.05)*1e3,2),x[0]) for x in o['h']]
    print(h[0],h[1],h[2],h[3],'must',o['must'],'grip',o['grip'],'tip',np.round(tp[:3],4).tolist(),'target',np.round(o['tip'],4).tolist() if o['tip'] else None,'lean',round(np.degrees(np.arccos(-F[2,2])),1),'point to head skin mm',dd,'e',round(e,2))
