"""writes fold.json and fold.bin for the Whole page from the computed runs of the open newborn.
oexport.py OUTDIR way1:a:b,way2:a:b,... grow.npz
Every second station and every second point round the ring, int16, difference to the frame before, gzip. The picture is calmer than the computation: the pleats are drawn rounded and shallower;
what they lose in depth the drawn wall gets in thickness, so the outer skin stands where the ridges stand."""
import os; os.environ.setdefault('KB','5'); os.environ.setdefault('ZIG','70')
import sys,gzip,json,re
sys_argv=sys.argv[:]; OUT=sys.argv[1]; CH=sys.argv[2].split(','); GR=sys.argv[3]
from omesh import *
from scipy.ndimage import gaussian_filter1d as gf, map_coordinates
M=build(); T=M['T']; n=NU*NV; F=M['V'].copy(); QF=np.load('ouv.npz'); W0=float(masses(M).sum()); s_=lambda u: np.clip(u,0,1)**2*(3-2*np.clip(u,0,1))
Dh,hb=headsdf(); sdf=lambda P: map_coordinates(Dh,[(P[:,0]-hb[0])/hb[3],np.abs(P[:,1])/hb[3],(P[:,2]-hb[2])/hb[3]],order=1,mode='constant',cval=1.)
AIR=9.11; H0,H1=.0024,.0145
A_=0.5*np.linalg.norm(np.cross(F[T[:,1]]-F[T[:,0]],F[T[:,2]]-F[T[:,0]]),axis=1); aw=np.zeros(n)
for k in range(3): np.add.at(aw,T[:,k],A_/3)
AU=aw.reshape(NU,NV).sum(1); AU/=AU.sum()
def normals(X):
    a=np.empty_like(X); a[1:-1]=X[2:]-X[:-2]; a[0]=X[1]-X[0]; a[-1]=X[-1]-X[-2]; b=np.roll(X,-1,1)-np.roll(X,1,1); N=np.cross(a,b); return N/np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
SU=float(os.environ.get('SU','3.2'))
def calm(x,g):
    """x as drawn, and how far the ridges stand out of it. g: how far every ring has let go"""
    X=x.reshape(NU,NV,3); Y=X.copy()
    for _ in range(2): Y=.5*Y+.25*(np.roll(Y,2,1)+np.roll(Y,-2,1))
    Y=.5*Y+.25*(np.roll(Y,1,1)+np.roll(Y,-1,1)); k=12; Z=np.concatenate([2*Y[:1]-Y[k:0:-1],Y,2*Y[-1:]-Y[-2:-k-2:-1]]); Z=gf(Z,SU,axis=0)[k:-k]
    w=s_((1-g)/.45)[:,None,None]; D=X+(Z-X)*w; N=normals(gf(D,3,axis=1,mode='wrap')); r=((X-D)*N).sum(2); a=gf(np.sqrt((r**2).mean(1)),3,mode='nearest')*1.35; return D.reshape(-1,3),a
def mend(x,g):
    """one small crease stays at the lower lip of the front opening: five points wide, triangles that turned over while still folded (seams 188 to 191). When the lip is open it is drawn out, over 32 points of the last 16 rings"""
    w=float(s_((g[NU-5]-.72)/.2))
    if w<=0: return x
    X=x.reshape(NU,NV,3).copy(); G9=F.reshape(NU,NV,3); ix=np.arange(174,207)%NV; s9=s_(np.linspace(0,1,len(ix)))[:,None]; D9=X-G9
    for u in range(NU-16,NU): wu=w*float(s_((u-(NU-16))/8.)); X[u,ix]=X[u,ix]*(1-wu)+(G9[u,ix]+D9[u,ix[0]]*(1-s9)+D9[u,ix[-1]]*s9)*wu
    return X.reshape(-1,3)
def load(f):
    a=np.fromfile(f+'.out',np.float32); a=a[:len(a)//(3*n)*3*n].reshape(-1,n,3).astype(float); q=np.fromfile(f+'.out.fu',np.float32).reshape(-1,2,NU); return a[:len(q)],q
FR=[];G_=[];HU=[];FN=[];IN=[];RIM=[]; pin=None
for c in CH:
    f,a,b=(c.split(':')+['',''])[:3]; X,q=load(f); a=int(a or 0); b=int(b) if b else len(X); L=[l for l in open(f+'.log').read().splitlines() if l.startswith('t ')]
    for k in range(a,b):
        FR.append(X[k]); G_.append(q[k,0]); HU.append(q[k,1]); FN.append(max(0.,float(re.search(r'arm (-?[0-9.]+) N',L[k]).group(1)))); IN.append(float(re.search(r'inside ([0-9.]+) L',L[k]).group(1))); RIM.append(float(re.search(r'over water (-?[0-9]+) mm',L[k]).group(1)))
    pin=np.fromfile(f+'.in',np.int32)[8+10*n:8+11*n] if pin is None else pin
XG,qg=load(GR); NB=int(os.environ.get('NB','15')); back=[0.]*len(FR); phase2=[0]*len(FR); LG=[l for l in open(GR+'.log').read().splitlines() if l.startswith('t ')] if os.path.exists(GR+'.log') else []
for k in range(1,NB+1):                                                       # the parent body backs away: part of the same computation
    FR.append(XG[k]); G_.append(qg[k,0]); HU.append(qg[k,1]); FN.append(0.); IN.append(float(re.search(r'inside ([0-9.]+) L',LG[k]).group(1)) if LG else IN[-1]); RIM.append(float(re.search(r'over water (-?[0-9]+) mm',LG[k]).group(1)) if LG else RIM[-1]); back.append(.199*k/NB); phase2.append(1)
FR=[mend(x,g) for x,g in zip(FR,G_)]; XG=XG[NB:]; qg=qg[NB:]; XG=np.stack([mend(x,q[0]) for x,q in zip(XG,qg)]); nE=len(FR); air=lambda h: AIR*float((AU*np.clip((h-H0)/(H1-H0),0,1)).sum())
pen=max(-1e3*float(sdf(x+[b,0,0]).min()) for x,b in zip(FR,back)); print('exit frames',nE,'deepest overlap with the head, mm',round(pen,1),'push max',max(FN))
V_L=list(np.maximum.accumulate([air(h) for h in HU])); i1=next(k for k,f in enumerate(FN) if k*.2>=float(os.environ.get('TPUSH','3.2'))-1e-6)
hp=pin>0; hand=[];
for x in FR: hand.append(float(np.percentile(x[hp,0],4))-.004)
kE=max(k for k,f in enumerate(FN) if f>.03); hm=max(hand[:kE+1]); hand=[h if k<=kE else hm for k,h in enumerate(hand)]; hand=list(np.maximum.accumulate(hand))
DR=[];HH=[]
for x,g,h in zip(FR,G_,HU): d,a=calm(x,g); DR.append(d); HH.append(h/2+a)
# as printed: 14 drawn layers, each with its outline in plan (half length, half width, height, profile, middle), from the first computed state
NL=14; P0=FR[0]; z0,z1=P0[:,2].min()-.0008,P0[:,2].max()+.0008; dz=(z1-z0)/NL; LAY=[]
for l in range(NL):
    q=P0[np.abs(P0[:,2]-(z0+(l+.5)*dz))<.8*dz]; a,b=q[:,0].min()-.001,q[:,0].max()+.001; hx,cx=(b-a)/2,(a+b)/2; st=np.linspace(a,b,13); pf=[]
    for v in st: w=np.abs(q[:,0]-v)<max(.7*(b-a)/12,.008); pf.append(np.abs(q[w,1]).max() if w.any() else 0)
    pf=np.array(pf); pf[[0,-1]]*=.6; LAY.append([round(float(hx),4),round(float(pf.max()),4),round(float(z0+l*dz),4),[round(float(v),4) for v in pf],round(float(cx),4)])
D0=DR[0].reshape(NU,NV,3); PRINT=dict(z=[round(float(z0),4),round(float(z1),4)],lay=LAY,pod=[round(float(v),4) for v in D0[62:79:8,0].mean(0)+[0,0,.006]],box=[round(float(v),4) for v in np.ptp(P0,axis=0)]); print('printed form',PRINT['box'],'pod',PRINT['pod'],'layers x',[(round(L[4]-L[0],3),round(L[4]+L[0],3),L[1]) for L in LAY][::3])
R=FR[-1]; c0=R[:,:2].mean(0)
def yaw(x): y=x[:,:2]-x[:,:2].mean(0); c=y.T@y; return 0.5*np.arctan2(2*c[0,1],c[0,0]-c[1,1])
def turn(x,a,c): k,s=np.cos(a),np.sin(a); y=x-np.r_[c,0]; return np.stack([k*y[:,0]+s*y[:,1],-s*y[:,0]+k*y[:,1],y[:,2]],1)
psi=yaw(R); Zf=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); H_=Zf['forms']['Feeler']['hull']; full=F.copy(); full[:,2]+=Zf['water_z']-float(np.interp(Zf['forms']['Feeler']['mass_kg'],H_['L'],H_['z']))
gr=dict(V=[],L=[],B=[],H=[],zmin=[],wl=[],wb=[],rim=[]); GF=[]; last=len(XG)-1; NE_=int(os.environ.get('NEND','8'))      # the last frames go over to the exact form (drawn)
for k in range(len(XG)+1):      # the first is the last of the way out, so nothing jumps
    if k<=last:
        y=yaw(XG[k]); y=y if abs(y-psi)<1 else y+np.pi*np.sign(psi-y); x=turn(XG[k],y,XG[k][:,:2].mean(0)); w9=s_((k-(last-NE_))/NE_);
        if k==last: STAND=[round(1e3*float(v)) for v in np.ptp(x,axis=0)]; print('stands by itself',STAND,'the exact form',[round(1e3*float(v)) for v in np.ptp(full,axis=0)]); end_mm=round(1e3*float(np.linalg.norm(x-full,axis=1).mean()),1); print('the last computed state against the exact form, mm: rms',round(1e3*float(np.sqrt(((x-full)**2).sum(1).mean())),1),'max',round(1e3*float(np.linalg.norm(x-full,axis=1).max()),1))
        x=x*(1-w9)+full*w9; g,h=qg[k,0],qg[k,1]; h=h*(1-w9)+.015*w9
    else: x,g,h=full,np.ones(NU),np.full(NU,.015)
    d,a=calm(x,g); GF.append(d); HH.append(h/2+a); w=d[:,2]<max(.0805,d[:,2].min()+.01); X=d.reshape(NU,NV,3)
    gr['V'].append(air(h)); gr['L'].append(np.ptp(d[:,0])); gr['B'].append(np.abs(d[:,1]).max()); gr['H'].append(d[:,2].max()-d[:,2].min()); gr['zmin'].append(d[:,2].min()); gr['wl'].append(np.abs(d[w,0]).max()); gr['wb'].append(np.abs(d[w,1]).max()); gr['rim'].append(min(X[0][:,2].min(),X[-1][:,2].min())-.0805)
kU=next(k for k in range(len(XG)) if qg[k,0].min()>.985); K_=len(gr['V']); V=np.r_[np.linspace(0,1,kU+1)*.92,.92+.08*np.arange(1,K_-kU)/(K_-1-kU)]      # the pump feeds evenly; unfolded with 92 percent of the air, the rest only makes the wall firm (the skins stretch by some 8 percent)
V=V_L[-1]+(AIR-V_L[-1])*V; gr['V']=list(V); print('all bonds gone at frame',kU,'of',len(V))
Q=1e-4; keep=(np.arange(0,NU,2)[:,None]*NV+np.arange(0,NV,2)[None]).ravel(); q=np.round(np.array([f[keep] for f in DR+GF])/Q).astype(np.int32); d=np.diff(q,axis=0,prepend=0); assert np.abs(d).max()<32768
st=np.round(np.stack([QF['u'][keep],QF['y'][keep]])/5e-5).astype(np.int32); d=np.concatenate([d.transpose(0,2,1).ravel(),st.ravel()]).astype('<i2'); raw=d.view(np.uint8).reshape(-1,2).T.copy().tobytes(); z=gzip.compress(raw,9); open(OUT+'fold.bin','wb').write(z); print('bytes',len(raw),len(z))
r=lambda a,k=4:[round(float(v),k) for v in a]
J=dict(kind='open soft sheet',nu=(NU+1)//2,nv=NV//2,n=len(keep),frames=nE,grown=len(GF),q=Q,quv=5e-5,phase=[2 if phase2[k] else 0 if k<i1 else 1 for k in range(nE)],back=r(back),valve=[r(x[hp].mean(0)) for x in FR],out=r([(x[:,0]+b>.281).mean() for x,b in zip(DR,back)],3),F_N=r(FN,2),V_L=r(V_L,3),p_Pa=[5000]*nE,step_mm=[0]+[round(1e3*float(np.linalg.norm(DR[k]-DR[k-1],axis=1).max()),1) for k in range(1,nE)],hand=r(hand),inside_L=r(IN,2),rim_mm=RIM,
    end=[round(float(c0[0]),4),round(float(c0[1]),4),0,round(float(psi),4)],pen_mm=round(pen,1),mu=.05,mass_kg=round(W0,3),lip=[.272,.107],grow={k:r(v) for k,v in gr.items()},V0=round(gr['V'][0],3),VF=round(gr['V'][-1],3),strain=0,end_mm=end_mm,stand_mm=STAND,full_mm=[round(1e3*float(v)) for v in np.ptp(full,axis=0)],print=PRINT,hq=5e-5,H=[int(round(v/5e-5)) for h in HH for v in np.asarray(h)[::2]])
json.dump(J,open(OUT+'fold.json','w'),separators=(',',':')); print({k:J[k] for k in ('frames','grown','end','pen_mm','V0','VF')},'i1',i1,'L',r(gr['L'])[::8],'B',r(gr['B'])[::8],'H',r(gr['H'])[::8],'rim mm',[round(1e3*v) for v in gr['rim']][::6]); print('hand',J['hand'][::4],'air',J['V_L'][::4],'out',J['out'][::4])
