from fd import *
# starts: work poses of all three arms
t=time.time();ST=[]
for k in 'BC':
    m=[o for o in D[k] if o['must']];
    for o in m[::len(m)//5][:6]:
        if not docked(o): continue
        S=Sc(k,o);s=starts(S,QF*0,200,tightest(o))
        if s: u=lift(s[0],S);ST.append((k,o,u[-1] if u else s[0]))
print('starts',len(ST),time.time()-t)
SW2=SW
PS=[];seen=set()
for k in 'B':
    for o in D[k][::20]:
        for e in scene_of(o)[4+len(o['h']):]:
            key=(e[3],tuple(np.round(e[1][:3].ravel(),3)))
            if e[1][0,3]<.08 and o['f'][0] and key not in seen: seen.add(key);PS.append((e[0],e[1],(),e[3]))
print('standing',[ (e[3],np.round(e[1][:3,3],3).tolist()) for e in PS])
C=[]
def ways(k,o,en,g,tries=5000):
    F_,h=field(o);a.scene(gel(o)+PS);a.field(F_,(0,));P,b=a.fold(en,g,.004,.0025,tries);a.field(None);return P,b
for k,o,en in ST:
    for r in range(2):
        P,b=ways(k,o,en,SW2);print(k,round(o["t"]/3600,2),b,len(P),round(time.time()-t,1),flush=True)
        if b==0: C.append(P[-1])
print('candidates',len(C),time.time()-t)
heads=[(SK['head'],hit.trans(.2425+d,0,0,y),(),'head') for d in np.arange(0,.74,.03) for y in(0,np.pi)]
def value(q,cut=.02):
    a.scene([(m,T,(0,) if i==0 else (),'tail') for i,(m,T) in enumerate(TAILS_)]+[*PS]+heads);return a.room(q,cut)
V=[(value(q),q) for q in C];V.sort(key=lambda v:-v[0]);print([round(v[0]*1e3,1) for v in V[:10]])
best=[]
for v,q in V[:4]:
    for it in range(1500):
        z=np.clip(q+rng.normal(0,[.2,.05,.015][it%3],6)*(rng.random(6)<.5),LO,HI);w=value(z)
        if w>v and a.move(q,z,.0005)[0]: v,q=w,z
    best.append((v,q));print(round(v*1e3,1),a.room(q,.02) and a.who(),np.round(q,3).tolist(),time.time()-t,flush=True)
best.sort(key=lambda v:-v[0])
for v,q in best:
    ok=[]
    for k,o,en in ST:
        F_,h=field(o);a.scene(gel(o)+PS);a.field(F_,(0,));w=a.plan(en,q,.0025,2500);ok.append(0 if w is None else len(w));a.field(None)
    print(round(v*1e3,1),ok,round(time.time()-t),flush=True)
pickle.dump(best,open('fold5.pkl','wb'))

# A: its head never leaves; it rests over the motors that wait on its platform
o=[o for o in D['A'] if o['f'][0]][5];mot=[(e[0],e[1],(),e[3]) for e in scene_of(o)[4+len(o['h']):]];F_,h=field(o);full=[(m,T,(0,) if i==0 else (),'tail') for i,(m,T) in enumerate(TAILS_)]+[(SK['head'],hit.trans(h[1],h[2],0,h[3]),(),'head')]+mot
SA=[];m=[o for o in D['A'] if o['must']]
for o1 in m[::len(m)//4][:4]:
    S=Sc('A',o1);s=starts(S,QF*0,200,tightest(o1));en=(lift(s[0],S) or [s[0]])[-1];a.scene(gel(o)+mot);a.field(F_,(0,));P,b=a.fold(en,SW,.004,.0025,1500);a.field(None);a.scene(full);SA.append((b,a.room(P[-1],.02),P[-1]));print('A',b,a.room(P[-1],.02),flush=True)
SA.sort(key=lambda s:s[0]);b,_,q=SA[0];a.scene(full);v=a.room(q,.02)
for it in range(3000):
    z=np.clip(q+rng.normal(0,[.2,.05,.015][it%3],6)*(rng.random(6)<.5),LO,HI);w=a.room(z,.015);n=a.inway(z,SW,.004)
    if w>.004 and n*.0001-w*2<b*.0001-v*2 and a.move(q,z,.002)[0]: v,q,b=w,z,n
print('A rest',b,round(v*1e3,1),np.round(q,3).tolist());pickle.dump(q,open('restA.pkl','wb'))
