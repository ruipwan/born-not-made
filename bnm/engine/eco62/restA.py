from plan import *
SW=hit.Field(lo_,hi_,.004,[]);FH=hit.Field(lo_,hi_,.004,[(SK['head'],hit.trans(.2425))]);SW.sweep(FH,200)
q1=pickle.load(open('fold5.pkl','rb'))[0][1]
# check of the straight ways
for k in 'BC':
    m=[o for o in D[k] if o['must'] and docked(o)]
    for o in m[::len(m)//3][:3]:
        S=Sc(k,o);s=starts(S,QF*0,200,tightest(o))
        if not s: print('no start');continue
        en=(lift(s[0],S) or [s[0]])[-1];h=docked(o)
        a.scene([(SK[n],hit.I,(0,) if n=='skin' else (),n) for n in('skin','lip','deck','feed')]+[(SK['head'],hit.trans(h[1],h[2],0,h[3]),(),'head')]+gel(o))
        r=[a.room(en+(q1-en)*u,.03)*1e3 for u in np.linspace(0,1,400)];a.scene(gel(o));a.field(field(h),(0,));f=[a.room(en+(q1-en)*u,.03)*1e3 for u in np.linspace(0,1,400)];w=a.plan(en,q1,.0025,4000);t=time.time();a.field(None);print(k,round(min(r),2),round(min(f),2),w is not None and len(w),flush=True)
        W=freeway(k,en,q1,[o],None);print('  freeway',None if W is None else len(W),round(time.time()-t,1),flush=True)
o=[o for o in D['A'] if o['f'][0]][5];h=docked(o);full=[(e[0],e[1],(0,) if e[3]=='tail skin' else (),e[3]) for e in scene_of(o)];rest=full[4+1:];SA=[]
m=[o for o in D['A'] if o['must'] and not o['grip']]
for o1 in m[::len(m)//8][:8]:
    S=Sc('A',o1);s=starts(S,QF*0,200,tightest(o1))
    if not s: continue
    en=(lift(s[0],S) or [s[0]])[-1];a.scene(gel(o)+rest);a.field(field(h),(0,));P,b=a.fold(en,SW,.004,.003,700);a.field(None);a.scene(full);SA.append((b,a.room(P[-1],.02),P[-1]));print('A',b,a.room(P[-1],.02),flush=True)
SA.sort(key=lambda s:s[0]);b,_,q=SA[0];a.scene(full);v=a.room(q,.02);T=time.time()
while time.time()-T<40:
    z=np.clip(q+rng.normal(0,rng.choice([.2,.05,.015]),6)*(rng.random(6)<.5),LO,HI);w=a.room(z,.015);n=a.inway(z,SW,.004)
    if w>.0035 and n*.0001-w*2<b*.0001-v*2 and a.move(q,z,.002)[0]: v,q,b=w,z,n
print('A rest',b,round(v*1e3,1),np.round(q,3).tolist());pickle.dump(q,open('restA.pkl','wb'))
