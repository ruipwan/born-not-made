"""writes fold.json and fold.bin for the Whole page. export3.py grow.npz : the way out is x6.npz (air little by little, a soft push from behind, the bowl is the slide)
 every second station and every second point round the ring (all creases stay), int16, difference to the frame before, gzip"""
from run import *
import sys,gzip,json
from place import sdf
D=np.load('x6.npz'); GR=np.load(sys.argv[1]); M=raft(build(GAM=68)); T=M['T']; NU,NV=M['NU'],M['NV']; n=NU*NV+2; W0=float(D['m'].sum()); OUT='/home/claude/born-not-made/simulator/whole/'
keep=np.r_[(np.arange(0,NU,2)[:,None]*NV+np.arange(0,NV,2)[None]).ravel(),NU*NV,NU*NV+1]
s_=lambda u: np.clip(u,0,1)**2*(3-2*np.clip(u,0,1)); BOX=np.array([[-.165,-.076,.014],[.006,.076,.081]]); LZ=.107
from scipy.ndimage import gaussian_filter1d as gf
def calm(x,w):
    """for the picture: the bud reads as one calm body. Axis and girth are faired along the length, the two limp tips are drawn tucked in as rounded points. w 1: bud, 0: as computed"""
    if w<=0: return x
    R=x[:NU*NV].reshape(NU,NV,3); c=R.mean(1); r=R-c[:,None]; E=22; ex=np.arange(NU)
    c1=c.copy(); 
    lin=lambda A,s: 2*np.concatenate([A[:1]]*1)[0]*0+gf(A,s,axis=0,mode='nearest')
    c1=lin(c,9); r1=gf(r,3.5,axis=0,mode='nearest'); q=np.linalg.norm(r1,axis=2).mean(1); q1=gf(np.linalg.norm(r,axis=2).mean(1),8,mode='nearest'); r1=r1*(q1/q)[:,None,None]
    for a,b,sg in ((E,E+14,1),(NU-1-E,NU-1-E-14,-1)):
        d=c1[a]-c1[b]; d/=np.linalg.norm(d); d[2]*=.5; d/=np.linalg.norm(d); Lt=1.15*q1[a]; base=r1[a]-np.outer(r1[a]@d,d)*.0
        for e in range(E):
            s=e/E; u=e if sg>0 else NU-1-e; f=(1-(1-s)**2)**.72; c1[u]=c1[a]+d*Lt*(1-s)**1.05; own=r1[u]*(q1[a]/max(q1[u],1e-6)); m=.35*s; r1[u]=(base*(1-m)+own*m)*max(f,.02)
    c2=gf(c1,1.5,axis=0,mode='nearest'); y=(c2[:,None]+r1); y=y.reshape(-1,3); y=np.vstack([y,y[:NV].mean(0),y[(NU-1)*NV:NU*NV].mean(0)]); return x*(1-w)+y*w
wV=lambda V: float(1-s_((V-34)/34))
K0=4; X=np.concatenate([D['a'],D['x'][None]])[K0:]; X[1:-1]=.25*X[:-2]+.5*X[1:-1]+.25*X[2:]                         # from the first moment at rest in the gel
Vx=[volume(q,T) for q in X]; XR=X; X=np.array([calm(q,wV(v)) for q,v in zip(X,Vx)])
x0=np.load('x6.npz')['a'][0]; xs=float(x0[:,0].min()); pn=np.r_[np.arange(5*NV),n-2]; dx=float(x0[pn,0].mean())-xs; pad=np.interp(.2*(K0+np.arange(len(X))),[.8,3.5,7],[xs,xs+(.25-dx-xs)*.5,.25-dx])          # the hand of the arm, as in the run
FN=[float(v) for v in __import__('re').findall(r'push ([0-9.]+) N',open('x6.log').read())]
N1=9; FR=[]; phase=[]; back=[]; Vl=[]; F=[]; hand=[]; X0=X[0]; lo,hi=np.percentile(X0,[.5,99.5],axis=0)
for k in range(N1):                                                                                             # out of the pack: drawn, not computed
    w=s_(k/N1); Z=BOX[0]+(np.clip(X0,lo-.004,hi+.004)-lo)/(hi-lo)*(BOX[1]-BOX[0]); FR.append(Z*(1-w)+X0*w); phase.append(0); back.append(0); Vl.append(5.7*w); F.append(0); hand.append(xs)
for k in range(len(X)): FR.append(X[k]); phase.append(1); back.append(0); Vl.append(Vx[k]); F.append(FN[min(len(FN)-1,k+K0)]); hand.append(float(min(pad[-1],np.percentile(X[k][:,0],.2)-.002)) if k+K0<=36 else float(pad[-1]))
for b in np.linspace(0,1,9)[1:]: FR.append(FR[-1].copy()); phase.append(2); back.append(float(.199*s_(b))); Vl.append(Vl[-1]); F.append(0); hand.append(hand[-1])
Vl=list(np.maximum.accumulate(Vl)); nE=len(FR); R=FR[-1]; c0=R[:,:2].mean(0)
pen=[float(sdf(q).min()) for q in XR]; pd=[float(sdf(FR[k]+[back[k],0,0]).min()) for k in range(N1,nE)]; print('exit frames',nE,'deepest overlap mm, computed',-1000*min(pen),'as drawn',-1000*min(pd),'at',int(np.argmin(pd)))
G=GR['a']; g=dict(V=[],L=[],B=[],H=[],zmin=[],wl=[],wb=[]); GF=[]; Zf=json.load(open(OUT+'whole_geom.json')); G=G[:1+next(k for k in range(len(G)) if volume(G[k],T)>77.5)]; idx=list(range(len(G))); full=M['V'].copy(); H_=Zf['forms']['Feeler']['hull']; full[:,2]+=Zf['water_z']-float(np.interp(Zf['forms']['Feeler']['mass_kg'],H_['L'],H_['z']))
def yaw(x): y=x[:,:2]-x[:,:2].mean(0); c=y.T@y; return 0.5*np.arctan2(2*c[0,1],c[0,0]-c[1,1])
def turn(x,a): c,s=np.cos(a),np.sin(a); y=x-np.r_[x[:,:2].mean(0),0]; return np.stack([c*y[:,0]+s*y[:,1],-s*y[:,0]+c*y[:,1],y[:,2]],1)
psi=yaw(R); print('turned at the start, degrees',np.degrees(psi),'and later',[round(float(np.degrees(yaw(G[k]))),1) for k in idx[::8]])
for k in idx+['full']:
    x=full if k=='full' else turn(G[k],yaw(G[k]))
    if k!='full':
        e=len(idx)-1-k
        if e<9: w9=s_(e/9); x=x*w9+full*(1-w9)                                                                   # the last frames meet the exact form
    vx=volume(x,T); x=calm(x,wV(vx)) if k!='full' else x; GF.append(x); w=x[:,2]<max(.0805,x[:,2].min()+.01); g['V'].append(vx); g['L'].append(np.ptp(x[:,0])); g['B'].append(np.abs(x[:,1]).max()); g['H'].append(x[:,2].max()-x[:,2].min()); g['zmin'].append(x[:,2].min()); g['wl'].append(np.abs(x[w,0]).max()); g['wb'].append(np.abs(x[w,1]).max())
g['V']=list(np.maximum.accumulate(g['V'])); Q=5e-5; q=np.round(np.array([f[keep] for f in FR+GF])/Q).astype(np.int32); d=np.diff(q,axis=0,prepend=0); assert np.abs(d).max()<32768
d=np.ascontiguousarray(d.astype('<i2').transpose(0,2,1)); raw=d.view(np.uint8).reshape(-1,2).T.copy().tobytes(); z=gzip.compress(raw,9); open(OUT+'fold.bin','wb').write(z); print('bytes',len(raw),len(z))
r=lambda a,k=4:[round(float(v),k) for v in a]; out=[float((f[:,0]+b>.281).mean()) for f,b in zip(FR,back)]
J=dict(kind='soft sheet',nu=(NU+1)//2,nv=NV//2,n=len(keep),frames=nE,grown=len(GF),q=Q,phase=phase,back=r(back),valve=[r(f[n-2]) for f in FR],out=r(out,3),F_N=r(F,2),V_L=r(Vl,2),p_Pa=[0]*nE,hand=r(hand),end=[round(float(c0[0]),4),round(float(c0[1]),4),0,round(float(psi),4)],pen_mm=round(-1000*min(pen),1),mu=.05,mass_kg=round(W0,3),lip=[.272,LZ],grow={k:r(v) for k,v in g.items()},V0=round(g['V'][0],2),VF=round(g['V'][-1],2),strain=0)
json.dump(J,open(OUT+'fold.json','w'),separators=(',',':')); print({k:J[k] for k in ('frames','grown','end','pen_mm','V0','VF')}, 'L',r(g['L'])[::8],'B',r(g['B'])[::8],'H',r(g['H'])[::8]); print('hand',J['hand'][::4],'V',J['V_L'][::4],'out',J['out'][::4])
