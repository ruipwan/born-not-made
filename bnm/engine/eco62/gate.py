"""the gate: the path the page plays, piece by piece, on the real surfaces. Every piece is a continuous movement (hit.c, arm_move) against all that stands there at both of its ends;
   nozzle, cup, crank and the part in the hand are bodies of the arm. python3 gate.py A|B|C"""
import resource,sys,json,collections,bisect,time
from reach import *
from scene import *
P=json.load(open(R+'whole-eco62/eco_path.json'));b=P['base'];BASE=base(b['x'],b['y'],b['z'],b['pitch_deg'],b['yaw_deg']);Lt=b['tool'];k=sys.argv[1];G=json.load(open(f'gate_{k}.json'))[k]
GELS=hit.box(.495,.40,.0006,(.2125,0,-.0003));NOZ=hit.rod(.0035,.0035,.03,Lt-.012);TIPN=(lambda A,B:hit.Mesh(np.vstack([A.v,B.v]),np.vstack([A.t,B.t+len(A.v)])))(hit.rod(.0038,.0016,Lt-.015,Lt-.005),hit.rod(.0016,.0014,Lt-.005,Lt-.0006));CUPN=hit.rod(.0040,.0075,Lt-.014,Lt-.0008);MID=hit.rod(.0038,.0038,Lt-.064,Lt-.015);PM_={}
def pm(n):
    if n not in PM_: PM_[n]=M('part_'+n)
    return PM_[n]
FOOT=hit.rod(b['foot']['r'],b['foot']['r'],-b['foot']['h'],-.0005,40)
def at(m,t):
    q=P[m]['t'];Q=P[m]['q'];i=min(max(bisect.bisect_right(q,t)-1,0),len(q)-1);j=min(i+1,len(q)-1);u=0 if i==j else np.clip((t-q[i])/(q[j]-q[i]),0,1);A,B=np.array(Q[6*i:6*i+6]),np.array(Q[6*j:6*j+6]);return A+(B-A)*u,P[m]['e'][i]+(P[m]['e'][j]-P[m]['e'][i])*u
def bar(m,t):
    w=0
    for c in P[m]['bar']:
        if t>=c[0]: w=c[2]+(c[3]-c[2])*min(1,(t-c[0])/(c[1]-c[0]))
    return w
def m4(F): X=np.eye(4);X[:3]=F;return X
BAR={}
def barmesh(w):
    n=max(1,int(np.ceil(w*12)));l=.01*n
    if n not in BAR: a=hit.box(l,.009,.009,(l/2,0,-.014));c=hit.rod(.0035,.0035,-.014,.014);V=np.vstack([a.v,c.v+[l,0,0]]);BAR[n]=hit.Mesh(V,np.vstack([a.t,c.t+len(a.v)]))
    return BAR[n]
AC={}
def build(e,w,part,Gp):
    X=hit.trans(0,0,.035*e);kk=(int(np.ceil(w*12)) if w>.02 else 0,part)
    if kk not in AC or part and np.abs(AC[kk][1]-Gp).max()>1e-9: AC[kk]=(build_(e,w,part,Gp),Gp)
    A=AC[kk][0]
    A.body_at(9,X);A.body_at(10,X)
    if kk[0]: A.body_at(11,X@hit.trans(0,0,Lt))
    return A
def build_(e,w,part,Gp):
    A=hit.Arm(BASE,ORG,LIM)
    for i,m in enumerate(LINKS): A.body(m,i,name=['base','link1','link2','link3','link4','link5','link6'][i])
    X=hit.trans(0,0,.035*e);A.body(hit.box(.03,.04,.052,(0,0,.004)),6,name='head');A.body(NOZ,6,name='stem');A.body(MID,6,X,name='stem out');A.body(CUPN if part else TIPN,6,X,name='tip')
    if w>.02: A.body(barmesh(w),6,X@hit.trans(0,0,Lt),name='crank')
    if part: A.body(pm(part),6,Gp,name='held '+part)
    n=A.names
    for i in range(len(n)):
        for j in range(i+2,len(n)):
            if i<5 or i==5 and j>7: A.pair(i,j)
    return A
def pmat(p): T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,p['y'])[:3,:3]@rotq(p['r']);T[:3,3]=p['c'];return T
def partpose(p,t):
    for m in 'AB':
        for h in P.get(m,{}).get('held',[]):
            if h['part']==p['id'] and 'wait' in h and t<=h['t0'] and p['c'][2]>.12: return pmat(dict(p,r=h['wait']))
    return pmat(p)
HM={1.:SK['head']}
def headm(s):
    s=round(s,2)
    if s not in HM: HM[s]=hit.Mesh(SK['head'].v*s,SK['head'].t)
    return HM[s]
def world(o,strict):
    W=[(SK['skin'],hit.I,(),'tail skin'),(SK['lip'],hit.I,(),'rim'),(SK['deck'],hit.I,(),'platform'),(SK['feed'],hit.I,(),'pouches')]
    for h in o['h']: W.append((headm(h[4]),hit.trans(h[1],h[2],h[5],h[3]),(),'head skin '+h[0]))
    if o['wet']>.003 and any(abs(h[1]-.2425)<.01 and abs(h[2])<.01 for h in o['h']): W.append((GELS,hit.trans(0,0,o['wet']),(0,1,8,9,10,11,12),'gel'))
    for p in o['parts']:
        if p['id']==o['held'] or max(p['s'])<.03 and p['s'][2]<.003: continue
        T=partpose(p,o['t']);m=pm(p['id']);soft=(8,9,10) if o['must'] else ()
        if p['g']:
            key=(p['id'],o['grown'])
            if key not in GR:
                old=[x for x in GR if x[0]==p['id']]
                if len(old)>6:
                    z=GR.pop(old[0])
                    if z: z.free()
                w=m.v@T[:3,:3].T+T[:3,3];f=w[m.t];keep=f[:,:,2].min(1)<o['grown']-.001;GR[key]=None
                if keep.any(): w=w.copy();w[:,2]=np.minimum(w[:,2],o['grown']-.0012);GR[key]=hit.Mesh(w,m.t[keep])
            if GR[key]: W.append((GR[key],hit.I,soft,p['id']))
        else: W.append((m,T,soft,p['id']))
    for m,(x,y,yw) in o['tails'].items():
        if m not in P: continue
        T0=hit.trans(x,y,0,yw);q,e=at(m,o['t']);F=ARMF.fk(q)
        for i,l in enumerate(LINKS): W.append((l,T0@m4(F[i]),(),f'arm {m} '+['base','link1','link2','link3','link4','link5','link6'][i]))
        W.append((HEADB,T0@m4(F[6]),(),f'arm {m} head'));W.append((hit.I is None or STEMF,T0@m4(F[6])@hit.trans(0,0,.035*e),(),f'arm {m} nozzle'))
        if bar(m,o['t'])>.02: W.append((barmesh(bar(m,o['t'])),T0@m4(F[6])@hit.trans(0,0,.035*e+Lt),(),f'arm {m} crank'))
        W.append((SK['skin'],T0,(),f'tail {m}'))
    return W
HEADB=hit.box(.03,.04,.052,(0,0,.004));STEMF=hit.rod(.0035,.0015,.0,Lt-.001);ARMF=arm(BASE,Lt)
ST=collections.Counter();MADE=collections.Counter();MINS=collections.defaultdict(lambda:9.);HITS=[];n=0;t0=time.time();V=0
def held(o):
    t=o['t']
    for h in P[k]['held']:
        if h['t0']<=t<=h['t1']: u=(t-h['t0'])/(h['t1']-h['t0']);return h['part'],np.array(h['g0']).reshape(4,4)
    if o['grip']:
        p=[p for p in o['parts'] if p['id']==o['grip']]
        if p and p[0]['own'] and max(p[0]['s'])>.03: q,e=at(k,t);return o['grip'],np.linalg.inv(m4(ARMF.fk(q)[6]))@partpose(p[0],t)
    return None,None
for o in G: o['held'],o['G']=held(o);o['next']=next((g['part'] for g in P[k]['grips'] if g['t0']-1.5<=o['t']<=g['t1']+1.5),None)
print('foot to skin, mm',round(hit.dist(FOOT,BASE,SK['skin'],hit.I,.05)*1e3,2))
for i in range(len(G)-1):
    o,p=G[i],G[i+1];qa,ea=at(k,o['t']);qb,eb=at(k,p['t']);still=np.abs(qa-qb).max()<1e-6 and abs(ea-eb)<1e-6;w=max(bar(k,o['t']),bar(k,p['t']))
    V=max(V,np.abs(qb-qa).max()/max(p['t']-o['t'],1e-6));part,Gp=(o['held'],o['G']) if o['held']==p['held'] else (None,None);A=build(max(ea,eb),w,part,Gp)
    must=o['must'] or p['must'];L=[dict(o,must=must,held=part or o['held'] or p['held'])]
    if o['h']!=p['h'] or o['tails']!=p['tails'] or o['parts']!=p['parts'] or o['grown']!=p['grown'] or len(o['tails'])>0: L.append(dict(p,must=must,held=part or o['held'] or p['held']))
    for s in L:
        W=world(s,0);sk={}
        while True:
            A.scene([(x[0],x[1],tuple(x[2])+sk.get(x[3],()),x[3]) for x in W][:158])
            m_=max(1,int(np.ceil(abs(ea-eb)*35/.25)));ok=True      # the nozzle slides: looked at in steps of a quarter of a millimetre
            for u_ in range(m_):
                if m_>1: build(max(ea+(eb-ea)*u_/m_,ea+(eb-ea)*(u_+1)/m_),w,part,Gp)
                x0,x1=qa+(qb-qa)*u_/m_,qa+(qb-qa)*(u_+1)/m_
                ok=A.room(qa,.004)>0 if still else A.move(x0,x1,0.)[0]
                if not ok: break
            if ok: break
            who=A.who();b_,_,x_=who.partition(' / ')
            fit=x_ not in sk and x_.startswith(('platform','tray','sheet','as_','pod','gel','cm5')) and (b_.startswith('held ') or b_=='tip' and (x_==str(o['next']) or x_ in('as_turn','as_link','as_hang') and s['parts'] and s['parts'][0] and any(q_['id']==x_ and q_['g'] for q_ in s['parts'])))
            if not fit: break
            MADE[who]+=1;sk[x_]=((12,) if w>.02 else (11,)) if b_.startswith('held ') else (10,)
        n+=1
        if not ok:
            who=A.who()
            ST[who]+=1;HITS.append((round(o['t'],2),round(p['t'],2),who,part))
        if not ok: break
    if i%2000==0: print(i,len(G),len(HITS),f'{time.time()-t0:.0f}s',flush=True)
    if ok:
        r=A.room(qb,.02);wh=A.who();MINS[wh]=min(MINS[wh],r)
print(k,'pieces',len(G)-1,'checks',n,'CUTS',len(HITS),f'{time.time()-t0:.0f}s','fastest joint rad/s',round(V,2))
print('touch by design (a part that is set in, on or out of its place):',MADE.most_common(20));print(ST.most_common(20));print('nearest, mm:',sorted([(round(v*1e3,2),w) for w,v in MINS.items()])[:16]);json.dump(HITS,open(f'hits_{k}.json','w'))
for h in HITS[:12]: print(h)
