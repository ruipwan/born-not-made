from plan import *
import plan as PL
AW=json.load(open('away.json'));PO=pickle.load(open('poses.pkl','rb'));Q1=pickle.load(open('fold5.pkl','rb'))[0][1];HUB={'A':QR['A'],'B':Q1,'C':Q1}
def full_scene(k,smp,ts=None,skip_part=None,strict=True):
    obs=[];seen=set()
    for o in smp:
        for e in scene_of(dict(o,cr=[0,0]))+others(k,o,ts)+gel(o):
            if e[3]==skip_part: continue
            key=(e[3],tuple(np.round(np.asarray(e[1])[:3].ravel(),4)))
            if key in seen: continue
            seen.add(key);obs.append((e[0],e[1],(0,) if e[3]=='tail skin' else (0,1,8,9) if e[3]=='gel' else () if strict else tuple(e[2]),e[3]))
    return obs[:158]
def split(obs,smp):
    ds=[docked(o) for o in smp];d=ds[0] if ds[0] is not None and all(x is not None and abs(np.cos(x[3])-np.cos(ds[0][3]))<1e-6 for x in ds) else None
    return [e for e in obs if e[3] not in('tail skin','rim','platform','pouches') and not(d is not None and e[3]=='head skin '+d[0])],d
def short(A,W,m,n=250):
    """cut corners, each new piece proved"""
    W=[np.array(w) for w in W]
    if A.move(W[0],W[-1],m)[0]: return [W[0],W[-1]]
    for _ in range(n):
        if len(W)<3: break
        i,j=sorted(rng.choice(len(W),2,replace=False))
        if j-i<2:
            if j+1<len(W) and i>0: # between points on pieces
                u,v=rng.random(2);p=W[i-1]+(W[i]-W[i-1])*u;q=W[j]+(W[j+1]-W[j])*v
                if A.move(p,q,m)[0]: W=W[:i]+[p,q]+W[j+1:]
            continue
        if A.move(W[i],W[j],m)[0]: W=W[:i+1]+W[j:]
    return W
def ease(A,q,goal=.0034,tries=700):
    """from a narrow place to a wider one, by small proved steps"""
    W=[np.array(q)];c=A.room(q,.01)
    for i in range(tries):
        if c>=goal: break
        z=np.clip(W[-1]+rng.normal(0,[.02,.06,.15][i%3],6)*(rng.random(6)<.6),A.lim[:,0],A.lim[:,1]);v=A.room(z,.01)
        if v>c+1e-5 and A.move(W[-1],z,min(c,v,.0012)*.5)[0]: W.append(z);c=v
    return W
def go_free(A,k,q0,q1,smp,ts=None,via=None,skip=None,m=.0022,tries=2500,cone=0,ext=0.):
    if A is a: out_(ext)
    obs=full_scene(k,smp,ts,skip);A.field(None);A.scene(obs)
    if min(A.room(q0,.01),A.room(q1,.01))<=.0008: obs=full_scene(k,smp,ts,skip,False)
    rest,d=split(obs,smp);A.cone(cone);out=None;pre=[np.array(q0)];post=[np.array(q1)]
    if A.room(q0,.01)<.0034: pre=ease(A,q0)
    if A.room(q1,.01)<.0034: post=ease(A,q1)
    Q0_,Q1_=q0,q1;q0,q1=pre[-1],post[-1]
    for mm in(m,.0015,.001):
        A.field(None);A.scene(obs)
        if min(A.room(q0,.02),A.room(q1,.02))<=mm*.7: continue
        for tr in range(4):
            A.scene(rest);A.field(PL.field(d),(0,));r=None
            if via is not None and tr<len(via):
                w=A.plan(q0,via[tr][0],mm,tries);r=None if w is None else list(w)+[np.array(v) for v in via[tr][1:]]
            if r is None: r=A.plan(q0,q1,mm,tries)
            if r is not None: r=short(A,list(r),mm,120)
            A.field(None);A.scene(obs)
            if r is None: continue
            if all(A.move(r[i],r[i+1],mm*.4)[0] for i in range(len(r)-1)): out=r;break
        if out is not None: break
    A.field(None);A.cone(0);return None if out is None else pre[:-1]+list(out)+post[::-1][1:]
def turn6(r,want,q):
    """joint 6 so that the tool's x axis points at want (the tool looks straight down)"""
    F=a.fk(r)[-1];c=np.arctan2(F[1,0],F[0,0]);v=r[5]-np.arctan2(np.sin(want-c),np.cos(want-c));v+=2*np.pi*np.round((q-v)/(2*np.pi));r=r.copy();r[5]=v;return r
def held(k,OO,md,ex,nst=150,want=2,keep=6):
    """all ways found to hold a thing along the samples OO: md the angle of the crank to the thing or None"""
    S=[Sc(k,o,None if md is None else md+o['pyaw'],ex) for o in OO];S[0].on(True);L=Lt+.035*S[0].o['ext'];p=S[0].tip();st=[]
    for i in range(nst):
        r=a.ik(p,[0,0,-1],L,(HUB[k]+rng.normal(0,.6,6)) if i%2 else rng.uniform(LO,HI),30)
        if r is None: continue
        for y in ([md+OO[0]['pyaw']] if md is not None else [rng.uniform(-3.1,3.1)]):
            z=turn6(r,y,0)
            if any(np.abs(z-s[1])[:5].max()<.08 for s in st): continue
            c=a.room(z,WANT,OM)
            if c>OM: st.append((min(c,WANT),z,y-OO[0]['pyaw']))
    st.sort(key=lambda s:-s[0]);out=[]
    for c,z,off in st[:keep]:
        Q=[z];q=z;ok=True
        for s in S[1:]:
            s.on(True);y=off+s.o['pyaw'];p=s.tip();L=Lt+.035*s.o['ext'];best=None
            for n in range(24):
                r=a.ik(p,[0,0,-1],L,q+(0 if n==0 else rng.normal(0,.1 if n<12 else .25,6)),25)
                if r is None or np.abs(r-q)[:5].max()>.6: continue
                r=turn6(r,y,q[5])
                if not LO[5]<r[5]<HI[5]: continue
                c=a.room(r,WANT,OM*.8)
                if c<=OM*.8 or not a.move(q,r,OM*.4)[0]: continue
                v=min(c,WANT)*60-np.abs(r-q).max()*.5
                if best is None or v>best[0]: best=(v,r)
                if n==0 and c>=WANT*.8: break
            if best is None: ok=False;break
            q=best[1];Q.append(q)
        if ok: out.append((S,Q,off))
        if len(out)>=want: break
    return out
PMESH={}
def armwith(pid,G,Gc=None,ex=0):
    A=arm(BASE,Lt,stem=False);A.body(hit.rod(.0040,.0075,Lt-.014,Lt-.001),6,hit.trans(0,0,.035*ex),name='nozzle');A.body(hit.rod(.0037,.0037,Lt-.064,Lt-.012),6,hit.trans(0,0,.035*ex),name='nozzle out');n=len(A.names)
    A.body(PMESH[pid] if pid in PMESH else PMESH.setdefault(pid,M('part_'+pid)),6,G,name='held '+pid)
    if Gc is not None: A.body(CRK,6,Gc,name='crank')
    PAIR(A)
    for i in range(6):
        for b in range(n,len(A.names)):
            if i<5 or b==n: A.pair(i,b)
    return A
def m4(F): X=np.eye(4);X[:3]=F;return X
def partT(o,pid):
    p=[p for p in o['parts'] if p['id']==pid][0];T=np.eye(4);T[:3,:3]=hit.trans(0,0,0,p['y'])[:3,:3]@rotq(p['r']);T[:3,3]=p['c'];return T
def carry(k,OO,vb=False):
    """take, carry, set down: the two ends as the piece needs them, the way between left to the planner"""
    pid=OO[0]['grip'];P=np.array([o['pc'] for o in OO]);Y=np.array([o['pyaw'] for o in OO]);n0=next(i for i in range(len(OO)) if np.linalg.norm(P[i]-P[0])>.007 or i>5)
    n0=max(n0,2);n1=len(OO)
    while n1>n0+1 and abs(Y[n1-1]-Y[-1])<.02 and np.hypot(*(P[n1-1]-P[-1])[:2])<.032 and P[n1-1][2]-P[-1][2]<.064: n1-=1
    a0,a1=OO[:n0],OO[n1:]
    ends={}
    M_=[None]+list(np.radians(np.arange(0,360,15)))
    for ex in(0,.4,.8):
        for md in M_:
            E=held(k,a1,md,ex)
            if E: ends[(ex,md)]=E
    if vb: print('   ends',pid,n0,n1,[(e,None if m is None else round(np.degrees(m))) for e,m in ends],flush=True)
    for (ex,md),E in sorted(ends.items(),key=lambda e:(e[0][1] is not None,e[0][0])):
        B=held(k,a0,md,ex,nst=500)
        if vb and B: print('   both',ex,md,flush=True)
        for Sb,Qb,offb in B:
            for Se,Qe,offe in E:
                qe=Qe
                if md is None and abs(np.sin((offe-offb)/2))>1e-3:       # held straight: the same turn of the tool at both ends
                    qe=[np.r_[q[:5],q[5]-(offb-offe)] for q in Qe];sh=2*np.pi*np.round((Qb[-1][5]-qe[0][5])/(2*np.pi));qe=[q+np.r_[0,0,0,0,0,sh] for q in qe]
                    if not all(LO[5]<q[5]<HI[5] for q in qe): continue
                    good=True
                    for s,q in zip(Se,qe): s.on(True);good&=a.room(q,.01,.0004)>.0004
                    if not good: continue
                for sh in(0,2*np.pi,-2*np.pi):
                    qq=[q+np.r_[0,0,0,0,0,sh] for q in qe]
                    if not all(LO[5]<q[5]<HI[5] for q in qq): continue
                    if abs(qq[0][5]-Qb[-1][5])>4.5: continue
                    F0=m4(a.fk(Qb[-1])[-1]);F1=m4(a.fk(qq[0])[-1]);G=np.linalg.inv(F0)@partT(a0[-1],pid);G1=np.linalg.inv(F1)@partT(a1[0],pid);Gc=None
                    if md is not None:
                        X,Y_,Z=Sb[-1].tip();T=np.eye(4);al=md+a0[-1]['pyaw'];T[:3,:3]=hit.trans(0,0,0,al)[:3,:3];T[:3,3]=(X,Y_,Z+.014);Gc=np.linalg.inv(F0)@T
                    A=armwith(pid,G,Gc,ex);W=go_free(A,k,Qb[-1],qq[0],[a0[-1],OO[(n0+n1)//2],a1[0]],skip=pid,m=.002,cone=.35,tries=1500)
                    if vb: print('     way',None if W is None else len(W),'G off',np.round(np.linalg.norm(G[:3,3]-G1[:3,3])*1e3,2),A.who(),flush=True)
                    if W is None: continue
                    ts=[o['t'] for o in a0];t0,t1=ts[-1],a1[0]['t'];s=np.r_[0,np.cumsum([np.abs(W[i+1]-W[i]).max() for i in range(len(W)-1)])];tw=t0+(t1-t0)*s/s[-1]
                    T_=ts+[float(t) for t in tw[1:-1]]+[o['t'] for o in a1];Q=list(Qb)+list(W[1:-1])+list(qq)
                    yield dict(T=T_,Q=Q,ext=ex,md=md,off=offb,last=Se[-1],first=Sb[0],free=(t0,t1,G.tolist(),G1.tolist()),pid=pid);break
def runs_of(O):
    runs=[];i=0;N=len(O)
    while i<N:
        if O[i]['must']:
            j=i
            while j+1<N and O[j+1]['must'] and O[j+1]['grip']==O[i]['grip'] and O[j+1]['t']-O[j]['t']<400: j+=1
            runs.append((i,j));i=j+1
        else: i+=1
    return runs
def solve(k,only=None,prev=None,n0=0,n1=None):
    O=D[k];runs=runs_of(O);RESTQ=PO[k][1];HW=[np.array(w) for w in PO[k][2]];hub=HUB[k];t0=time.time()
    if np.abs(HW[0]-hub).max()>1e-6: HW=[hub]+HW
    first=next(o for o in O if docked(o));a.scene(gel(first));a.field(PL.field(docked(first)),(0,));RAW=HW;HW=short(a,HW,.0022,400);a.field(None);print(k,'hub to rest',len(HW),flush=True)
    if k=='B':
        import poses as PS;OPW=[np.array(w) for w in PO['open'][2]];a.scene(PS.pods);a.field(PL.field(None),(0,));OPW=short(a,OPW,.0022,500);a.field(None);print('open fold',len(OPW),flush=True)
    q=RESTQ;out=[(O[0]['t'],q,0.)];bad=[];last=None;cr=[];free=[];soft=pl=0;cw=[]
    if prev is not None and n0>0:
        o=O[runs[n0-1][1]];z=[i for i,t in enumerate(prev['t']) if t<=o['t']+1e-6];out=[(prev['t'][i],prev['q'][i],prev['ext'][i]) for i in z];q=out[-1][1];last=Sc(k,o,None,out[-1][2]);cr=[c for c in prev['cr'] if c['t0']<=o['t']];cw=[c for c in prev['cw'] if c[1]<=o['t']+1e-6];free=[f for f in prev['free'] if f[1]<=o['t']+1e-6]
        if cw and cw[-1][3]==1: X_=a.fk(q)[-1];last=Sc(k,o,float(np.arctan2(X_[1,0],X_[0,0])),out[-1][2])
    def emit(ts,Q,ex):
        for i,(t,v) in enumerate(zip(ts,Q)):
            t=float(t)
            if t<=out[-1][0]: t=out[-1][0]+.02
            out.append((t,np.array(v),float(ex if np.isscalar(ex) else ex[i])))
    dur=lambda W,sp=.6:max(1.5 if sp>1 else 2.5,sum(np.abs(W[i+1]-W[i]).max() for i in range(len(W)-1))/sp)
    def path(W,ta,tb,e0,e1):
        if len(W)<2: emit([tb],W,e1);return
        s=np.r_[0,np.cumsum([max(np.abs(W[i+1]-W[i]).max(),1e-6) for i in range(len(W)-1)])];s/=s[-1];emit(ta+(tb-ta)*s,W,e0+(e1-e0)*s)
    def rest_way(q0,sm,ts,rev=False):
        w=go_free(a,k,q0,RESTQ,sm,ts,via=[HW,RAW])
        if w is None and not rev: w=go_free(a,k,q0,RESTQ,sm,ts,via=[HW,RAW],m=.0016,tries=20000)
        if w is None and rev and g: w=go_free(a,k,q0,RESTQ,sm,ts,m=.0016,tries=20000)
        return None if w is None else (w[::-1] if rev else w)
    g=None
    allruns=runs
    if n1 is not None: runs=runs[:n1+1]
    for n,(i,j) in enumerate(runs):
        if only and n not in only or n<n0: continue
        g=O[i]['grip'];big=bool(g) and g.startswith(('as_','pod'));pi=runs[n-1][1] if n and not only else None
        if only: out[-1]=(O[i]['t']-40,out[-1][1],0);last=None;q=RESTQ
        gap=O[pi+1:i] if pi is not None else [];ta=O[pi]['t'] if pi is not None else O[i]['t']-40;tb=O[i]['t'];idle=pi is None or any(v['f'][0] or v['f'][1] for v in gap) or tb-ta>120
        if not idle and not g and last is not None and last.al is None and O[pi]['grip'] is None:
            S=[Sc(k,o) for o in O[pi+1:j+1]];Q,m=track(q,S)
            if m==len(S): emit([s.o['t'] for s in S],Q,[s.o['ext'] for s in S]);q=Q[-1];last=S[-1];soft+=1;continue
        def options():
            if g:
                if g!='as_hang':
                    y0=O[i]['pyaw'];pr=[None]+([O[i]['cr'][1]-y0] if O[i]['cr'][0]>.02 else []);push=k=='B' and g.startswith('as_mot')
                    if push: pr=[None]+list(np.radians(np.arange(0,360,30)))
                    for md in pr:
                        for ex in(None,.4,.8):
                            for S,Q,off in held(k,O[i:j+1],md,ex,900 if push else 300,keep=16 if push else 6): yield S,Q,md,[s.o['ext'] for s in S],[s.o['t'] for s in S],None
                    if big:
                        for c in carry(k,O[i:j+1],vb=True): yield [c['first'],c['last']],c['Q'],c['md'],c['ext'],c['T'],c
                else:
                    for ex in(.2,.4,.3,.5,.1,.6,.25,.15,.35,.7):
                        for S,Q,off in held(k,O[i:j+1],None,ex,1500,keep=40): yield S,Q,None,ex,[s.o['t'] for s in S],None
            else:
                mx0=min(tightest(o) for o in O[i:j+1])
                # what follows without letting go of the path: up to the next idle time or the next thing to take
                z=j
                for (i2,j2) in runs[n+1:]:
                    gp=O[z+1:i2]
                    if O[i2]['grip'] or any(v['f'][0] or v['f'][1] for v in gp) or O[i2]['t']-O[z]['t']>120 or j2-i>170: break
                    z=j2
                AH={}
                for att in range(4):
                    e_=None if att==0 else .25*att;S=[Sc(k,o,None,None if e_ is None else float(np.clip(o['ext']+e_,0,1.5))) for o in O[i:j+1]];cand=[]
                    for c in starts(S[0],q if not idle else hub,260+200*att,mx0)[:14]:
                        Q,m=track(c,S,first=True)
                        if m<len(S): continue
                        far=0;qq=Q[-1]
                        for x in range(j+1,z+1):
                            if x not in AH: AH[x]=Sc(k,O[x])
                            r_,m_=track(qq,[AH[x]])
                            if m_<1: break
                            far+=1;qq=r_[-1]
                        cand.append((far,Q))
                        if far==z-j and len(cand)>2: break
                        if len(cand)>=(5 if att==0 else 9): break
                    cand.sort(key=lambda c:-c[0])
                    for far,Q in cand: yield S,Q,None,[s.o['ext'] for s in S],[s.o['t'] for s in S],None
        done=False;tries=0
        for S,Q,md,ex,T,c in options():
            tries+=1;keep=(len(out),len(cw))
            if tries>24: break
            up=lift(Q[0],S[0]);en=up[-1] if up else Q[0];exs=lift(q,last) if last is not None else [];sx=exs[-1] if exs else q;e0=out[-1][2];e1=float(ex if np.isscalar(ex) else ex[0])
            quick=bool(g) and tb<500 or pi is not None and bool(O[pi]['grip']) and ta<500;sp_=1.15 if quick else .6;tl_=1. if quick else 1.5;te_=.6 if quick else 1.
            hin=2. if md is not None else 0.;hout=2. if last is not None and last.al is not None and pi is not None else 0.
            if hout:      # let go: up, draw the crank in, then away
                W=[q]+list(exs);path(W,ta,ta+2,e0,e0) if len(W)>1 else None;emit([ta+2+hout],[sx],e0);cw.append((ta+2,ta+2+hout,1,0));ta_=ta+2+hout;q_=sx;exs=[]
            else: ta_=ta;q_=q
            tb_=tb-2-hin if hin else tb
            if hin and len(up)<3: print('   low lift',g,len(up),flush=True)
            if idle:
                AWs=[w for w in AW if k=='B' and pi is not None and ta<w['u']<tb];lo_hub=AWs and AWs[0]['u']-ta<150;hi_hub=AWs and tb-AWs[-1]['dock']<150
                if hi_hub:
                    w2=go_free(a,k,en,hub,[O[i]]+gap[-1:],([tb-5.4,tb-2.7,tb] if quick else [tb-8,tb-4,tb]));w2=None if w2 is None else w2[::-1]
                else: w2=rest_way(en,[O[i]]+gap[-1:],([tb-5.4,tb-2.7,tb] if quick else [tb-8,tb-4,tb]),True)
                if w2 is None:
                    if big: print('   no way in',a.who(),flush=True)
                    del out[keep[0]:],cw[keep[1]:];continue
                if pi is not None:
                    sm=[O[pi]]+gap[:1];w1=go_free(a,k,sx,hub,sm,([ta,ta+2.7,ta+5.4] if quick else [ta,ta+4,ta+8])) if lo_hub else rest_way(sx,sm,([ta,ta+2.7,ta+5.4] if quick else [ta,ta+4,ta+8]))
                    if w1 is None:
                        print('   no way out',n,a.who(),flush=True)
                        del out[keep[0]:],cw[keep[1]:];continue
                    lim1=AWs[0]['u']-1 if AWs else tb_;lim2=AWs[-1]['dock']+1 if AWs else ta_
                    if len(exs): path([q_]+list(exs),ta_,ta_+tl_,e0,e0);ta_+=tl_
                    if e0>.01: emit([ta_+te_],[sx],0.);ta_+=te_
                    q_=sx;e0=0.;W1=[q_]+list(w1[1:]);d1=min(dur(W1,sp_),(lim1-ta_)*(.95 if lo_hub else .45));path(W1,ta_,ta_+d1,e0,0);inhub=bool(lo_hub)
                    for wi in AWs:
                        if not inhub: d=dur(HW);path(HW[::-1],wi['u']-1-d,wi['u']-1,0,0)
                        d=dur(OPW,.35);path(OPW,wi['clear']+1,wi['clear']+1+d,0,0);path(OPW[::-1],wi['near']-1-d,wi['near']-1,0,0);inhub=True
                        if wi is not AWs[-1] or not hi_hub: d=dur(HW);path(HW,wi['dock']+1,wi['dock']+1+d,0,0);inhub=False
                    lo_t=max(out[-1][0],lim2)
                else: lo_t=ta_
                t_in=tb_;add=[] if hin or not up else list(up[::-1])+[Q[0]];W2=list(w2)
                if add: t_in-=tl_
                if e1>.01: t_in-=te_
                d2=min(dur(W2,sp_),(t_in-lo_t)*(.95 if hi_hub else .45) if AWs else (t_in-ta_)*.45);out.append((max(t_in-d2,out[-1][0]+.02),W2[0],0.));path(W2,t_in-d2,t_in,0,0)
                if e1>.01: emit([t_in+te_],[en],e1);t_in+=te_
                if add: path(add,t_in,tb_,e1,e1)
                if not hin: out.pop()
            else:
                w=go_free(a,k,sx,en,[O[pi]]+gap[::max(1,len(gap)//2)]+[O[i]],[ta,(ta+tb)/2,tb],ext=min(e0,e1),tries=2500 if tries<4 else 12000)
                if w is None:
                    if tries==1: a.scene(full_scene(k,[O[pi]]+gap[::max(1,len(gap)//2)]+[O[i]],[ta,tb]));print('   between',n,O[pi]['grip'],g,'from',round(a.room(sx,.02)*1e3,1),a.who(),'to',round(a.room(en,.02)*1e3,1),a.who(),np.round(sx,2).tolist(),np.round(en,2).tolist(),'lift',len(exs),flush=True)
                    del out[keep[0]:],cw[keep[1]:];continue
                dn=[] if hin else list(up[::-1][1:])+[Q[0]];W=[q_]+list(exs)+list(w[1:])+dn;et=min(e0,e1);na=len(exs);nb=len(dn)
                X_=[e0+(et-e0)*(min(x_,na)/na if na else (x_>0)) if x_<len(W)-1-nb else et+(e1-et)*((x_-(len(W)-1-nb))/nb if nb else 0) for x_ in range(len(W))]
                s_=np.r_[0,np.cumsum([max(np.abs(W[x_+1]-W[x_]).max(),1e-6) for x_ in range(len(W)-1)])];emit(ta_+(tb_-ta_)*s_/s_[-1],W,X_)
                if not hin: out.pop()
            if hin:
                emit([tb_+hin],[en],e1);cw.append((tb_,tb_+hin,0,1));W=list(up[::-1])+[Q[0]];path(W,tb-2,tb,e1,e1);out.pop()
            emit(T,Q,ex);q=Q[-1];last=S[-1];done=True;pl+=1
            if g: cr.append(dict(t0=T[0],t1=T[-1],part=g,crank=md is not None))
            if c: free.append(c['free']+(c['pid'],))
            break
        if not done: bad.append((n,i,j,round(O[i]['t']/3600,3),g,j-i+1,idle,tries));print('NO',k,bad[-1],flush=True)
        elif big: print('ok',k,n,g,None if md is None else round(np.degrees(md)),flush=True)
        if pl%5==0 or n%60==0: print(k,n,len(runs),f"{time.time()-t0:.0f}s soft {soft} planned {pl} bad {len(bad)}",flush=True)
    if not only:
        e=O[runs[-1][1]];ex_=lift(q,last);sx=ex_[-1] if ex_ else q;t_=e['t'];e0=out[-1][2]
        w=rest_way(sx,[e],[e['t'],e['t']+8])
        if w is None: bad.append('last')
        else:
            if ex_: path([q]+list(ex_),t_,t_+2,e0,e0);t_+=2
            if last.al is not None: emit([t_+2],[sx],e0);cw.append((t_,t_+2,1,0));t_+=2
            if e0>.01: emit([t_+1],[sx],0.);t_+=1
            W1=[sx]+list(w[1:]);path(W1,t_,t_+dur(W1),0,0)
        if n1 is not None:
            z=next(i for i,t in enumerate(prev['t']) if t>=out[-1][0] and np.abs(prev['q'][i]-RESTQ).max()<1e-6);t_=prev['t'][z];print('joined at',t_,'after',out[-1][0],flush=True)
            out+=[(prev['t'][i],prev['q'][i],prev['ext'][i]) for i in range(z,len(prev['t']))];cw+=[c for c in prev['cw'] if c[0]>=t_];cr+=[c for c in prev['cr'] if c['t0']>=t_];free+=[f for f in prev['free'] if f[0]>=t_]
    print(k,'runs',len(runs),'bad',bad,'soft',soft,'planned',pl,'poses',len(out),f"{time.time()-t0:.0f}s",flush=True);return dict(t=[o[0] for o in out],q=np.array([o[1] for o in out]),ext=[o[2] for o in out],cr=cr,cw=cw,free=free,bad=bad)
if __name__=='__main__':
    k=sys.argv[1];ot=[v for v in sys.argv[2:] if v in'ABC'];only=[int(v) for v in sys.argv[2:] if v.isdigit()] or None
    for m in ot: r=pickle.load(open(f'path_{m}.pkl','rb'));OTHER[m]=(r['t'],r['q'],r['ext'])
    n0=[int(v[4:]) for v in sys.argv if v.startswith('from')];prev=pickle.load(open(f'path_{k}.pkl','rb')) if n0 else None
    n1=[int(v[2:]) for v in sys.argv if v.startswith('to')]
    r=solve(k,only,prev,n0[0] if n0 else 0,n1[0] if n1 else None)
    if not only: pickle.dump(r,open(f'path_{k}.pkl','wb'))
