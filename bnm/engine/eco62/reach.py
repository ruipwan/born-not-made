from scene import *
import time,multiprocessing as mp
D=json.load(open('/tmp/eco/tasks.json'))
_z=sorted([(o['t'],o['tip'][2]) for k in 'AB' for o in D[k] if o['draw'] and o['t']>15000 and o['t']<40000]);_t=[a for a,b in _z];_m=np.maximum.accumulate([b for a,b in _z])
import bisect
for k in 'ABC':
    for o in D[k]:
        i=bisect.bisect_right(_t,o['t']);o['grown']=float(_m[i-1]) if i else 0
def rotq(q): x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
BOX={};PM={};GR={}
def boxm(s): k=tuple(np.round(s,5)); BOX.setdefault(k,hit.box(*[max(v-.0005,2e-4) for v in s])); return BOX[k]
TOOL=(7,8)       # head and nozzle
def scene_of(o,base_touch=(0,),parts=True):
    obs=[(SK['skin'],hit.I,base_touch,'tail skin'),(SK['lip'],hit.I,(),'rim'),(SK['deck'],hit.I,(),'platform'),(SK['feed'],hit.I,(),'pouches')]
    for h in o['h']: obs.append((SK['head'],hit.trans(h[1],h[2],0,h[3]),(),'head skin '+h[0]))
    if parts:
        for p in o['parts']:
            if max(p['s'])<.03 and p['s'][2]<.003 or not parts and p.get('own'): continue      # flat tiles on the tray: only the cup comes near
            T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,p['y'])[:3,:3]@rotq(p['r']);T[:3,3]=p['c'];m=PM.get(p['id'])
            if m is None: m=PM[p['id']]=M('part_'+p['id'])
            if p.get('g'):
                key=(p['id'],round(o['grown'],3))
                if key not in GR:
                    w=m.v@T[:3,:3].T+T[:3,3];f=w[m.t];keep=f[:,:,2].min(1)<key[1]-.001;GR[key]=None
                    if keep.any(): w=w.copy();w[:,2]=np.minimum(w[:,2],key[1]-.0005);GR[key]=hit.Mesh(w,m.t[keep])
                if GR[key]: obs.append((GR[key],hit.I,(8,9),p['id']))
                continue
            obs.append((m,T,(6,7,8,9) if p.get('own') else (8,9) if o.get('must') or p.get('soft') else (),p['id']))
    if o['cr'][0]>.02:
        w,an=o['cr'];x,y,z=o['tip'];T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,an)[:3,:3]@rpy(0,-(1-w)*np.pi/2,0);T[:3,3]=(x,y,z+.014);obs.append((CRK,T,(6,7,8,9),'crank'))
        if o['grip']:
            pass
    return obs
CRK=hit.box(.12,.009,.009,(.06,0,0))
def wetof(o): return o['wet']+.002 if o['h'] and abs(np.hypot(o['h'][0][1],o['h'][0][2])-.2425)<.01 and o['wet']>.003 else None
WM=0b1111100  # links 2 to 6 stay over the gel; base and link 1 stand in the tail, where there is none
def sols(a,o,Lt,rng,tilts=(0,10,20),n=40,margin=.003,want=1,near=None):
    out=[];L=Lt+.035*o['ext'];p=np.array(o['tip'])
    for tl in tilts:
        for _ in range(n if tl==0 else n):
            f=rng.uniform(0,2*np.pi);s=np.sin(np.radians(tl));ax=[s*np.cos(f),s*np.sin(f),-np.cos(np.radians(tl))]
            q0=rng.uniform(a.lim[:,0],a.lim[:,1]) if near is None or rng.random()<.3 else near+rng.normal(0,.3,6)
            q=a.ik(p,ax,L,q0,30)
            if q is None: continue
            r=a.room(q,.03,margin)
            if r>margin: out.append((q,tl,r))
            if len(out)>=want: return out
    return out
def job(c):
    x,y,z,p,Lt=c;B=base(x,y,z,p);v=min(hit.dist(LINKS[0],B,SK[n],hit.I,.05) for n in('skin','deck','feed','lip'))
    if v<.003: return None
    a=arm(B,Lt,stem=False);a.body(hit.rod(.0045,.0045,.03,Lt),6,name='nozzle');PAIR(a);rng=np.random.default_rng(1);ok=0;bad=[]
    for o in SM:
        a.scene(scene_of(o),wetof(o),WM)
        s=sols(a,o,Lt,rng,(0,) if o['grip'] else (0,10,20));ok+=bool(s)
        if not s: bad.append(o['k']+'%.2f'%(o['t']/3600))
    return ok,c,round(v*1e3),bad[:8]
def PAIR(a):
    for i in range(len(a.names)):
        for j in range(i+2,len(a.names)):
            if (a.names[i],a.names[j]) in(('link5','head'),): continue
            if a.names[i] in('link6','head','nozzle','nozzle out'): continue
            a.pair(i,j)
if __name__=='__main__':
    SM=[]
    for k in 'ABC':
        t=[dict(o,k=k) for o in D[k] if o['must']]; P=np.array([o['tip'] for o in t]);d=np.full(len(t),9.);i=0
        for _ in range(34 if k!='B' else 24): SM.append(t[i]);d=np.minimum(d,np.linalg.norm(P-P[i],axis=1));i=int(d.argmax())
    SM+= [dict(o,k='A') for o in D['A'] if o['grip'] and o['edge']][::3]+[dict(o,k='B') for o in D['B'] if o['grip'] and o['edge']][::4]
    print(len(SM));t0=time.time()
    C=[(x,y,z,p,Lt) for x in(-.16,-.14,-.12,-.1) for y in(0,) for z in(.02,.04) for p in(0,10,20) for Lt in(.06,.08,.1)]
    with mp.get_context('fork').Pool(2) as pool: R=[r for r in pool.imap_unordered(job,C) if r]
    R.sort(key=lambda r:-r[0]);[print(*r) for r in R[:16]];print(round(time.time()-t0),'s')
