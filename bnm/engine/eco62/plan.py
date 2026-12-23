import sys,time,pickle
from reach import *
FO=json.load(open('fold.json'));cB=FO['c'];x,y,z,p,w,Lt=cB;BASE=base(x,y,z,p,w);QF=np.array(FO['q'])
try: QR={'A':pickle.load(open('restA.pkl','rb')),'B':pickle.load(open('fold5.pkl','rb'))[0][1]};QR['C']=QR['B']
except Exception: QR=None
a=arm(BASE,Lt,stem=False);a.body(hit.rod(.0024,.0015,Lt-.014,Lt-.001),6,name='nozzle');a.body(hit.rod(.0037,.0037,Lt-.064,Lt-.012),6,name='nozzle out');PAIR(a);LO,HI=a.lim[:,0],a.lim[:,1]
_ex=[None]
def out_(e):
    if e!=_ex[0]: [a.body_at(i,hit.trans(0,0,.035*float(e))) for i in(8,9)];_ex[0]=e
OM=0.0012;WANT=.006;MOVE=.0025
OTHER={}      # finished arms: k -> (t[], q[])
def qat(k,t):
    T,Q=OTHER[k][:2];i=min(max(bisect.bisect_right(T,t)-1,0),len(T)-1);j=min(i+1,len(T)-1);u=0 if j==i or T[j]==T[i] else np.clip((t-T[i])/(T[j]-T[i]),0,1);return Q[i]+(Q[j]-Q[i])*u
def eat(k,t): T=OTHER[k][0];return OTHER[k][2][min(max(bisect.bisect_right(T,t)-1,0),len(T)-1)]
def others(k,o,ts=None):
    out=[]
    for m in OTHER:
        if m==k: continue
        P=[h for h in o['h']];side={'A':'Q','C':'P'}.get(m);h=[h for h in P if h[0]==side]
        if not h: continue
        h=h[0];H=hit.trans(h[1],h[2],0,h[3]);Tm=H@hit.trans(-.2425)      # the other tail stands at the back port of that head
        for t in (ts or [o['t']]):
            F=a.fk(qat(m,t))
            for i,mesh in enumerate(LINKS): M4=np.eye(4);M4[:3]=F[i];out.append((mesh,Tm@M4,(),m+' '+a.names[i]))
            M4=np.eye(4);M4[:3]=F[6];out.append((a.keep[7],Tm@M4,(),m+' head'));out.append((a.keep[8],Tm@M4@hit.trans(0,0,.035*eat(m,t)),(),m+' nozzle'))
    return out
GELS=hit.box(.495,.40,.0006,(.2125,0,-.0003))
def gel(o): v=wetof(o);return [(GELS,hit.trans(0,0,v),(0,1,8,9),'gel')] if v else []
class Sc:      # what stands round the arm at a sample
    def __init__(s,k,o,al=None,ex=None):
        if ex is not None: o=dict(o,ext=ex)
        s.o=o;s.al=al;s.obs=scene_of(dict(o,cr=[0,0]))+others(k,o)+gel(o)
        if al is not None:
            X,Y,Z=s.tip();T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,al)[:3,:3];T[:3,3]=(X,Y,Z+.014);s.obs.append((CRK,T,(6,7,8,9),'crank'))
        s.w=None
    def tip(s):
        if s.al is None: return s.o['cup'] if s.o['cr'][0]>.02 else s.o['tip']
        c=s.o['cup'];return [c[0]-.12*np.cos(s.al),c[1]-.12*np.sin(s.al),c[2]+.025]
    def on(s,near=False): out_(s.o['ext']);a.scene([(m,T,tuple(sk)+((8,9) if near and (n[:4]=='plat' or n[:4]=='head' and s.o['grip']) else ()),n) for m,T,sk,n in s.obs],s.w,WM)
_last={}
for k in 'ABC':      # the two shoulder motors wait turned like the third one: then one and the same grip serves at both ends
    for o in D[k]:
        for p in o['parts']:
            if p['id'] in('as_mot1','as_mot2') and abs(p['c'][0]-.04)<.002 and p['c'][2]>.125: p['r']=[0,0,0,1]
# the nozzle rests on the wall where the old print path runs into it
_TN=hit.rod(.0042,.0018,.016,-.0002);RAISED={}
for k in 'ABC':
    z_=[]
    for o in D[k]:
        if o['grip'] or o['f'][0] or o['f'][1] or o['tip'][2]>=.06: continue
        X,Y,Z=o['tip'];zz=Z
        for h in o['h']:
            if h[0]=='N': continue
            while zz<Z+.03 and hit.dist(_TN,hit.trans(X,Y,zz),SK['head'],hit.trans(h[1],h[2],0,h[3]),.01)<.0021: zz+=.0005
        for q_ in o['parts']:      # and on the tray that the parts are printed on
            if q_['id']=='tray':
                if 'tray' not in PM: PM['tray']=M('part_tray')
                T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,q_['y'])[:3,:3]@rotq(q_['r']);T[:3,3]=q_['c']
                while zz<Z+.03 and hit.dist(_TN,hit.trans(X,Y,zz),PM['tray'],T,.01)<.0015: zz+=.0005
        if zz>Z: z_.append(zz-Z);o['tip']=[X,Y,zz]
    RAISED[k]=(len(z_),round(max(z_ or [0])*1e3,1))
if __name__!='__main__': print('raised on the wall (samples, most mm):',RAISED,flush=True)
for k in 'ABC':
    for o in D[k]:
        X,Y,Z=o['tip'];c,an=o['cr'];o['ext0']=o['ext'];o['ext']=float(np.clip(max(o['ext'],(wetof(o)+.042-Z-Lt)/.035 if wetof(o) else 0),0,1.4));o['cup']=[X+.12*np.cos(an),Y+.12*np.sin(an),Z-.025] if c>.02 else o['tip']
        own=[p for p in o['parts'] if p['id']==o['grip']];o['pyaw']=0;o['pc']=None
        if own:
            for p in own: p['own']=1
            y=2*np.arctan2(own[0]['r'][2],own[0]['r'][3])+own[0]['y'] if own[0]['id']!='as_hang' else 0
            if _last.get('g')==o['grip'] and o['t']-_last['t']<60: y=_last['y']+np.arctan2(np.sin(y-_last['y']),np.cos(y-_last['y']))
            _last.update(g=o['grip'],t=o['t'],y=y);o['pyaw']=y;o['pc']=own[0]['c']
rng=np.random.default_rng(0)
def ax(t,f): s=np.sin(t);return np.array([s*np.cos(f),s*np.sin(f),-np.cos(t)])
def zof(q): F=a.fk(q);return F[-1][:,2]
def tl(q): return np.arccos(np.clip(-zof(q)[2],-1,1))
def tightest(o): return 0 if (o['grip'] or o['cr'][0]>.02) else np.radians(14) if o['tip'][2]<.033 else np.radians(12)
def step(q,sc,near,mx,floor=OM,limit=.5):
    """the next pose on the path, close to q; more room if there is a choice"""
    o=sc.o;p=sc.tip();L=Lt+.035*o['ext'];z=zof(q);t=np.arccos(np.clip(-z[2],-1,1));f=np.arctan2(z[1],z[0]);best=None
    A=[ax(min(t,mx)*.93,f)]
    def tryit(v,seed,force=False):
        nonlocal best
        r=a.ik(p,v,L,seed,25)
        if r is None: return
        j=np.abs(r-q)[:5].max()
        if j>limit: return
        c=a.room(r,WANT,0)
        if c<=floor: return
        s=min(c,WANT)*60-j*.5-np.arccos(np.clip(-v[2],-1,1))*.15
        if best is None or s>best[0]: best=(s,r,c)
    tryit(A[0],q)
    if best is None or best[2]<WANT*.9:
        for n in range(14 if best else 50):
            if mx>0: v=ax(np.clip(t+rng.normal(0,.12),0,mx),f+rng.normal(0,.6) if t>.03 else rng.uniform(0,6.283));tryit(v,q+rng.normal(0,.05,6))
            else: tryit(A[0]*0+[0,0,-1],q+rng.normal(0,.12 if n<30 else .3,6))
            if best and best[2]>=WANT*.9: break
    return best and best[1]
def track(q,scs,near=True,first=False):
    out=[];mx0=None
    for i,sc in enumerate(scs):
        sc.on(near);mx=0 if sc.al is not None else tightest(sc.o)
        r=step(q,sc,near,mx) if not(first and i==0) else q
        if r is None: return out,i
        if not(first and i==0) and not a.move(q,r,OM*.5)[0]: 
            return out,i
        out.append(r);q=r
    return out,len(scs)
def starts(sc,q0,n,mx,near=True):
    sc.on(near);S=[];L=Lt+.035*sc.o['ext'];p=sc.tip()
    for i in range(n):
        t=0 if mx==0 or i%2==0 else rng.uniform(0,mx);r=a.ik(p,ax(t,rng.uniform(0,6.283)),L,q0+rng.normal(0,.15+.5*(i/n),6) if i<n/3 else rng.uniform(LO,HI),30)
        if r is None: continue
        c=a.room(r,WANT,OM)
        if c>OM and not any(np.abs(r-s[1])[:5].max()<.1 for s in S): S.append((np.abs(r-q0)[:5].sum()*.1-min(c,WANT)*150+t*1.,r))
    S.sort(key=lambda s:s[0]);return [s[1] for s in S]
def lift(q,sc,h=.014,top=.044):      # straight back from the work, along the vertical, until the nozzle is clear too
    out=[];p=np.array(sc.tip());L=Lt+.035*sc.o['ext'];z=zof(q);r=q;sc.on(True);c0=a.room(q,.01)
    for i in range(1,int(top/.002)+1):
        n=a.ik(p+[0,0,.002*i],z,L,r,25)
        if n is None or np.abs(n-r)[:5].max()>.3: break
        sc.on(True);c=a.room(n,.01)
        if c<min(OM,c0): break
        r=n;c0=c;out.append(r)
        if .002*i>=h-1e-9:
            sc.on(False)
            if a.room(r,.01)>.0026: break
    return out
lo_,hi_=(-.56,-.215,-.02),(.72,.215,.42)
_F={}
def docked(o):
    for h in o['h']:
        if abs(h[1]-.2425)<.0008 and abs(h[2])<.0008: return h
def field(h):
    k=None if h is None else round(np.cos(h[3]))
    if k not in _F: _F[k]=hit.Field(lo_,hi_,.004,[(SK[n],hit.I) for n in('skin','lip','deck','feed')]+([(SK['head'],hit.trans(h[1],h[2],0,h[3]))] if h else []))
    return _F[k]
def freeway(k,q0,q1,smp,ts,tries=2500):
    """from q0 to q1, clear of everything that stands there at the times of smp: searched with the field, then every piece proved on the real surfaces"""
    obs=[];seen=set()
    for o in smp:
        for e in scene_of(dict(o,cr=[0,0]))+others(k,o)+gel(o):
            key=(e[3],tuple(np.round(np.asarray(e[1])[:3].ravel(),4)))
            if key in seen: continue
            seen.add(key);obs.append((e[0],e[1],(0,) if e[3]=='tail skin' else (0,1,8,9) if e[3]=='gel' else (),e[3]))
    obs=obs[:158];ds=[docked(o) for o in smp];d=ds[0] if ds[0] is not None and all(x is not None and abs(np.cos(x[3])-np.cos(ds[0][3]))<1e-6 for x in ds) else None
    rest=[e for e in obs if e[3] not in('tail skin','rim','platform','pouches') and not(d is not None and e[3]=='head skin '+d[0])]
    for m in(MOVE,.0016,.001):
        a.field(None);a.scene(obs)
        if min(a.room(q0,.02),a.room(q1,.02))<=m*.6: continue
        a.scene(rest);a.field(field(d),(0,))
        for go in range(3):
            r=a.plan(q0,q1,m,tries)
            if r is None: break
            a.field(None);a.scene(obs);ok=all(a.move(r[i],r[i+1],m*.4)[0] for i in range(len(r)-1));a.scene(rest);a.field(field(d),(0,))
            if ok: a.field(None);return r
    a.field(None);return None
def yawset(Q,al):      # joint 6 turns the tool so that the part keeps its heading
    out=[];last=None
    for q,az in zip(Q,al):
        q=q.copy();F=a.fk(q)[-1];cur=np.arctan2(F[1,0],F[0,0]);d=np.arctan2(np.sin(az-cur),np.cos(az-cur));v=q[5]-d      # the tool looks down: joint 6 turns the other way
        if last is not None: v=last+np.arctan2(np.sin(v-last),np.cos(v-last))
        q[5]=v;last=v;out.append(q)
    s=np.array([q[5] for q in out]);m=(s.max()+s.min())/2;k=np.round(m/(2*np.pi));
    for q in out: q[5]-=2*np.pi*k
    return out
