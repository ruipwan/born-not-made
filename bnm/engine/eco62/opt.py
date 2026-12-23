from reach import *
import multiprocessing as mp,time,sys
def grips():
    G=[]
    for k in 'AB':
        cur=None
        for o in D[k]:
            if o['grip']:
                if cur is None or cur['id']!=(k,o['grip'],0 if o['t']-cur['o'][-1]['t']<30 else 1): cur={'id':(k,o['grip'],0),'o':[],'k':k};G.append(cur)
                cur['o'].append(o)
            else: cur=None
    return G
GR_=[g for g in grips()]
BIG=[g for g in GR_ if g['id'][1].startswith(('as_','pod'))]
SMALL=[g for g in GR_ if g['id'][1] in('ti0','ti3','ti6','so0','so6','flexrv','cm5','ti2')]
DR=[o for k in 'ABC' for o in [q for q in D[k] if q['draw']][::(97 if k!='C' else 190)]]
def direct(o):
    if o['cr'][0]<=.02: return o
    x,y,z=o['tip'];an=o['cr'][1];return dict(o,tip=[x+.12*np.cos(an),y+.12*np.sin(an),z-.025],cr=[0,0])
def bestroom(a,o,Lt,rng,n,tilts,cap=.004):
    a.scene(scene_of(o),wetof(o),WM);b=-.001;L=Lt+.035*o['ext']
    for _ in range(n):
        tl=np.radians(rng.choice(tilts));f=rng.uniform(0,6.283);q=a.ik(o['tip'],[np.sin(tl)*np.cos(f),np.sin(tl)*np.sin(f),-np.cos(tl)],L,rng.uniform(a.lim[:,0],a.lim[:,1]),25)
        if q is None: continue
        r=a.room(q,cap,max(b,0));b=max(b,r)
        if b>=cap: break
    return b
def score(c,n=160):
    x,y,z,p,w,Lt=c;B=base(x,y,z,p,w);v=min(hit.dist(LINKS[0],B,SK[m],hit.I,.05) for m in('skin','deck','feed','lip'))
    if v<.003: return -99,c,[]
    a=arm(B,Lt,stem=False);a.body(hit.rod(.0045,.0045,.03,Lt-.004),6,name='nozzle');PAIR(a);rng=np.random.default_rng(0);s=0;note=[]
    for g in BIG:
        idx=sorted({0,len(g['o'])//3,2*len(g['o'])//3,len(g['o'])-1});m=[]
        for f in((lambda o:o),direct): m.append(min(bestroom(a,f(g['o'][i]),Lt,rng,n,[0]) for i in idx) if (f is not direct or g['o'][0]['cr'][0]>.02) else -1)
        v=max(m);s+=v*1e3;note.append((g['id'][1],round(max(m)*1e3,1),'cd'[int(np.argmax(m))]))
    for g in SMALL: v=bestroom(a,g['o'][-1],Lt,rng,n,[0]);s+=v*1e3*.5;note.append((g['id'][0]+g['id'][1],round(v*1e3,1)))
    for o in DR: v=bestroom(a,o,Lt,rng,n,[0,10,20]);s+=v*1e3*.5;(v<.002) and note.append((round(o['t']/3600,2),round(v*1e3,1)))
    return round(s,1),c,note
if __name__=='__main__':
    r=np.random.default_rng(5);t0=time.time();best=[]
    C=[(-.12,0,.02,0,90,.08)]+[(r.uniform(-.17,-.095),r.uniform(-.02,.02),r.uniform(-.005,.05),r.choice([0,0,8,15,-8]),r.choice([90,-90,180]),r.uniform(.055,.095)) for _ in range(150)]
    with mp.get_context('fork').Pool(2) as P:
        for s in P.imap_unordered(score,C): best.append(s);best.sort(key=lambda q:-q[0]);open('opt.txt','w').write('\n'.join(map(str,best[:8]))+f'\n{len(best)} {time.time()-t0:.0f}s')
        for it in range(6):
            C=[tuple(np.array(b[1])+r.normal(0,1,6)*[.008,.006,.006,3,0,.006]*(.8**it)) for b in best[:4] for _ in range(6)]
            for s in P.imap_unordered(score,C): best.append(s);best.sort(key=lambda q:-q[0]);open('opt.txt','w').write('\n'.join(map(str,best[:8]))+f'\n{len(best)} {time.time()-t0:.0f}s')
    open('opt.txt','a').write(' done')
