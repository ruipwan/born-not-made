"""Round 21: the way out as on the Quilted page. A path model, checked against the head: the pack (3 lengths, bow on top at the port side) is straightened by two air channels in the floor, lies as a flat, cupped strip from the pack over the lip, is pushed at the stern while air is fed with the advance, so that every section opens only when it has passed the lip; the parent body backs away for the last part.
Writes birth_tail.bin (int16, 0.02 mm) and birth_tail.json. Frame: the head at the start (HOME); the head itself moves back by back(t)."""
import json, numpy as np, sys
from scipy.ndimage import map_coordinates, gaussian_filter1d
Z=np.load('prep3.npz'); X0=Z['X']; rest=Z['rest'].copy(); D=Z['D']; xs,ys,zs=Z['xs'],Z['ys'],Z['zs']; h=xs[1]-xs[0]; NU,NV,_=X0.shape; M=json.load(open('meta3.json')); G=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); WL=G['water_z']
def sdf(P):      # P (...,3) in the frame of the head
    c=[(P[...,0]-xs[0])/h,np.abs(P[...,1])/h,(P[...,2]-zs[0])/h]; return map_coordinates(D,c,order=1,mode='nearest')
def grad(P,e=0.002): return np.stack([(sdf(P+np.eye(3)[k]*e)-sdf(P-np.eye(3)[k]*e))/(2*e) for k in range(3)],-1)
ss=lambda x: np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
rx=-rest[:,:,0].mean(1); rx=rx-rx.max()      # bow at 0, stern negative
CUM=M['seg']; xf=M['bow']; Ls=CUM[1]; LEN=CUM[-1]; s=np.linspace(0,LEN,NU); body=-rx.min(); xr=float(X0[-1,:,0].mean()); ADV=xr+LEN-xf      # the strip is straight when the stern has not moved and the bow has gone ADV
gir=np.array([np.linalg.norm(np.roll(rest[u],-1,0)-rest[u],axis=1).sum() for u in range(NU)])
# line of the strip: the height of its middle over x (head frame): off the pack, up the bowl, over the lip, down to the water
flo=np.array([ (lambda col: zs[np.where(col>0.0)[0][0]] if (col>0).any() else 0.2)(np.where(zs<0.14, D[np.clip(int((x-xs[0])/h),0,len(xs)-1),0,:], 1)[np.searchsorted(zs,-0.028):]) for x in xs]) if 0 else None
def floor(x):
    i=int(np.clip((x-xs[0])/h,0,len(xs)-1)); col=D[i,0,:]; w=np.where(col<0)[0]; w=w[zs[w]<0.2]; return zs[w].max()+h/2 if len(w) else -0.013
fx=np.linspace(-0.25,0.42,300); fz=np.array([floor(x) for x in fx]); LIPX=fx[np.argmax(np.where(fx>0.2,fz,-1))]; LIPZ=fz[np.where(fx>0.2)].max(); print('lip',LIPX,LIPZ,'body',body,'strip',LEN,'fold',Ls)
keelz=rest[:,:,2].min()
# the hull of the tail: liters under a height, for the full size
import base64
TL=G['tail']; RR=(np.frombuffer(base64.b64decode(TL['v']),np.int16).reshape(-1,3)*TL['scale']).reshape(-1,2*TL['mt'],3)[:, :TL['mt']]
zs_=np.linspace(-0.03,0.20,47); VL=np.zeros(47)
for i in range(1,len(RR)-1):
    r=RR[i]; dx=abs(RR[i+1][:,0].mean()-RR[i-1][:,0].mean())/2
    pz=np.concatenate([r[:,2],[r[-1,2],r[0,2]]]); py=np.concatenate([r[:,1],[0,0]])
    fz=np.linspace(-0.03,0.20,231); W_=np.zeros(231)
    for q,z in enumerate(fz):
        c=[]
        for e in range(len(pz)-1):
            if (pz[e]-z)*(pz[e+1]-z)<0: c.append(py[e]+(py[e+1]-py[e])*(z-pz[e])/(pz[e+1]-pz[e]))
        W_[q]=max(c)-min(c) if len(c)>=2 else (max(c) if c else 0)
    VL+=2*np.interp(zs_,fz,np.cumsum(W_)*(fz[1]-fz[0]))*dx*1000
AR_=TL['area_m2']/G['forms']['parent']['area_m2']; SH=0.642*1.07*AR_; MASS_T=SH+0.098+0.10
def fl(sc): return float(np.interp(MASS_T/sc**3,VL,zs_))
print('tail shell kg',SH,'mass',MASS_T,'hull L',VL[-1],[ (sc,round(1000*(fl(sc)*sc)),'opening over water mm',round(1000*(0.0933-fl(sc))*sc)) for sc in (0.44,0.6,0.8,1.0)])
ZF=WL-fl(0.44)*0.44+keelz; draft=0
json.dump(dict(lip=[float(LIPX),float(LIPZ)]),open('lip.json','w'))
def line(x,ztop):      # middle of the flat strip
    inside=np.interp(x,[-0.2,-0.02,0.10,0.20,LIPX-0.01,LIPX+0.02],[ztop,ztop,max(ztop,0.075),0.100,LIPZ+0.011,LIPZ+0.010]); out=LIPZ+0.010-(LIPZ+0.010-ZF)*ss((x-LIPX-0.02)/0.13); return np.where(x<LIPX+0.02,inside,out)
def strip(w,R):      # flat tube, two walls, cupped to a trough of radius R: ring point v -> (across, up). v=0 the middle of the floor
    v=np.arange(NV)/NV; t=np.where(v<0.25,v*4,np.where(v<0.75,2-4*v,4*v-4)); up=((v>0.25)&(v<0.75)).astype(float); up=np.clip(1.2*np.cos(2*np.pi*(v-0.5))+0.0,-1,1)*0.5+0.5; a=t*w/2/R; r=R-0.0065*(up-0.5); return np.stack([r*np.sin(a), R-r*np.cos(a)],1)
def frame(adv,back,fill,keel):
    """adv: how far the strip has come out of the pack; back: how far the head has moved back"""
    P=np.zeros((NU,NV,3)); op=np.zeros(NU); zt=X0[...,2].max()
    # stations still in the pack lie still; the fold rolls along the length under the strand
    mv=np.zeros(NU)
    for u in range(NU):
        a=s[u]
        if a<=CUM[1]: m=1.0
        elif a<=CUM[2]: m=ss((CUM[1]+(CUM[2]-CUM[1])*min(1,adv/ADV)-a)/0.03+0.5) if adv<ADV*0.98 else 1.0
        else: m=ss((adv-ADV*0.98)/(ADV*0.02)) if adv<ADV else 1.0
        mv[u]=m if adv>1e-6 else 0
    ztop=np.interp(adv,[0,ADV,ADV+0.1],[zt+0.004,0.036,0.036])
    xs_=xf-s*(1-0)+adv                      # along the strand
    xlip=LIPX-back
    xo=xs_.copy()
    # outside, the stations take the spacing of the open body (a little shorter than the strip)
    L0=xlip+0.03; k=body/LEN; xo=np.where(xs_>L0,L0+(xs_-L0)*k,xs_)
    for u in range(NU):
        x=xo[u]; o=ss((x-(xlip+0.015))/0.16); o*=fill; op[u]=o*mv[u]
        g=gir[u]; w=max(g/2,0.004); R=max(np.interp(x+back,[0.02,0.16,LIPX],[0.24,0.20,0.118]),w/np.pi*1.08)
        fl=strip(w,R); zc=float(line(np.array(x+back),ztop)); flat=np.stack([np.full(NV,x),-fl[:,0],zc+fl[:,1]],1)
        full=np.stack([np.full(NV,x),-rest[u,:,1],ZF+rest[u,:,2]-keelz],1)
        # opening: first the trough stands up, then the round form; between them the section is a pleated oval
        z0=(1-o)*zc+o*ZF; mid=flat*(1-o)+full*o
        P[u]=X0[u]*(1-mv[u])+mid*mv[u]
    return P,op
def smooth(P,n=2):
    for _ in range(n): P[1:-1]=0.25*P[:-2]+0.5*P[1:-1]+0.25*P[2:]
    return P
def clear(P,back,n=14,d=0.0028):
    for _ in range(n):
        Q=P+[back,0,0]; dd=sdf(Q); bad=dd<d
        if not bad.any(): break
        g=grad(Q); g/=np.linalg.norm(g,axis=-1,keepdims=True)+1e-9; push=np.where(bad,np.minimum(d-dd,0.006),0)[...,None]*g
        for ax,k in ((1,3),(0,1)): push=np.where(np.abs(push)>0,push,0); 
        P=P+push
    return P
# schedule: a keel opens the folds, b push while the air follows, c crank, d the parent body backs away
XARM=0.027; CR=0.12; XE=XARM+CR        # the needle of the crank reaches this far (head frame)
adv_a=ADV                              # straight: the stern at the rear, the bow over the lip
def stern(adv): return xf-LEN+adv
adv_c=XE-(xf-LEN); need=LIPX+0.045-(xf-LEN); BACK=need-adv_c+0.02; print('after the folds the bow at',xf+adv_a,'push to',adv_c,'back',BACK)
F=[]; meta=[]
def add(adv,back,fill,ph): P,op=frame(adv,back,fill,1); P=smooth(P,2) if adv>0 else P; P=clear(P,back); F.append((P,back)); meta.append((ph,adv,back,float((P[...,0].mean(1)>LIPX-back).mean()),op))
for t in np.linspace(0,1,34): add(adv_a*ss(t)*0.999+0,0,1,0)
for t in np.linspace(0,1,40)[1:]: add(adv_a+(adv_c-adv_a)*t,0,1,1)
for t in np.linspace(0,1,26)[1:]: add(adv_c,BACK*ss(t),1,2)
A=np.array([f[0] for f in F]); 
# the lower the frame to frame noise the better: a light smoothing in time
A=gaussian_filter1d(A,1.0,axis=0,mode='nearest')
pen=[]; 
for i,(P,b) in enumerate(F): pen.append(float(-(sdf(A[i]+[b,0,0])).min()))
print('frames',len(A),'worst overlap mm',1000*max(pen),'at',int(np.argmax(pen)),'out',meta[-1][3]); np.savez('kin.npz',A=A,back=np.array([f[1] for f in F]),D=D,xs=xs,ys=ys,zs=zs)

np.round(A/2e-5).astype(np.int16).tofile('birth_tail.bin'); g2=json.load(open('birth_old.json')) if 0 else {}
bk=[m[2] for m in meta]; val=[[float(A[i][-1,:,k].mean()) for k in range(3)] for i in range(len(A))]
Xc=float(A[-1][0,:,0].mean()+rest[0,:,0].mean()); MASS=MASS_T; mu=0.3
F_=[ (0 if m[0]!=1 else round(float(mu*MASS*9.81*(0.35+0.65*np.clip(m[3]*1.4,0,1))),2)) for m in meta]
json.dump(dict(kind='path',nu=NU,nv=NV,frames=len(A),dt=1.0,q=2e-5,fi=M['fi'],phase=[m[0] for m in meta],back=[round(float(b),4) for b in bk],valve=[[round(q,4) for q in v] for v in val],out=[round(m[3],3) for m in meta],F_N=F_,V_L=[round(float(1.7*(m[4]*gir).sum()/gir.sum()),2) for m in meta],p_Pa=[200]*len(A),pen_mm=round(1000*max(pen),1),end=[round(Xc,4),0.0,round(ZF-keelz,4),0.0],mu=mu,mass_kg=MASS,rod_m=CR,reach_m=XE,lip=[round(float(LIPX),3),round(float(LIPZ),3)],fold_mm=[round(1000*(CUM[k+1]-CUM[k])) for k in range(3)]),open('birth_tail.json','w'))
print('F max',max(F_),'end',Xc,ZF-keelz)

b=json.load(open('birth_tail.json')); b['ply']=json.load(open('ply.json')); b['hull']=dict(z=[round(float(z),4) for z in zs_],L=[round(float(v),3) for v in VL]); b['mass_kg']=round(MASS_T,3); b['mL']=round(642*AR_); json.dump(b,open('birth_tail.json','w'))
