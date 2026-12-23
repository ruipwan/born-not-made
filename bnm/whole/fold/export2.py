"""writes fold.json and fold.bin for the Whole page. export2.py grow.npz : the way out is q1a (raft, first air, the floor becomes a slope) + q2a (slides) + q3 (the swelling follows the stern and squeezes the rest out)
 every second station and every second point round the ring (all creases stay), int16, difference to the frame before, gzip"""
from run import *
import sys,gzip,json
from place import sdf
P=np.load('p3.npz'); a1,a2,a3=[np.load(f)['a'] for f in ('q1a.npz','q2a.npz','q3.npz')]; x3=np.load('q3.npz')['x']; GR=np.load(sys.argv[1]); M=raft(build()); T=M['T']; NU,NV=M['NU'],M['NV']; n=NU*NV+2; W0=float(P['m'].sum()); OUT='/home/claude/born-not-made/simulator/whole/'
keep=np.r_[(np.arange(0,NU,2)[:,None]*NV+np.arange(0,NV,2)[None]).ravel(),NU*NV,NU*NV+1]
s_=lambda u: np.clip(u,0,1)**2*(3-2*np.clip(u,0,1)); BOX=np.array([[-.165,-.076,.014],[.006,.076,.081]]); LZ=.107
X=np.concatenate([a1[1:21],a2[1:25],a3[1:32],x3[None]]) if len(a3)>31 else np.concatenate([a1[1:21],a2[1:25],a3[1:],x3[None]])
t1=np.arange(1,21)*.2; t2=np.arange(1,25)*.2; t3=np.arange(1,len(X)-44+1)*.2
bed=np.radians(np.r_[np.interp(t1,[0,1,4],[0,0,13.5]),np.interp(t2,[0,6],[13.5,25]),np.interp(t3,[0,3],[23,34])])
b0=np.r_[np.full(44,-.285),np.interp(t3,[0,6],[-.042,.2])]
Y=X.copy()
for _ in range(1): Y[1:-1]=.25*Y[:-2]+.5*Y[1:-1]+.25*Y[2:]                                                      # the joints of the three runs: a light smoothing in time
X=Y; N1=9; FR=[]; phase=[]; back=[]; Vl=[]; flz=[]; bd=[]; xs=[]; X0=X[0]; lo,hi=np.percentile(X0,[.5,99.5],axis=0); D0=X0.copy()
for k in range(N1):                                                                                             # out of the pack: drawn, not computed. The floor comes up under it and lifts it to the height of the lip
    w=s_(k/N1); Z=BOX[0]+(np.clip(X0,lo-.004,hi+.004)-lo)/(hi-lo)*(BOX[1]-BOX[0]); y=Z*(1-w)+X0*w; FR.append(y); phase.append(0); back.append(0); Vl.append(5*w); flz.append(min(LZ,max(.002,float(y[:,2].min())-.004))); bd.append(0); xs.append(-.285)
stern=np.array([np.percentile(x[:,0],.3) for x in X]); stern=np.maximum.accumulate(np.convolve(np.pad(stern,3,mode='edge'),np.ones(7)/7,'valid')); 
for k in range(len(X)): FR.append(X[k]); phase.append(1); back.append(0); Vl.append(volume(X[k],T)); flz.append(LZ); bd.append(bed[k]); xs.append(float(min(stern[k]-.004,.20)))
for b in np.linspace(0,1,9)[1:]: FR.append(FR[-1].copy()); phase.append(2); back.append(float(.199*s_(b))); Vl.append(Vl[-1]); flz.append(LZ); bd.append(float(bed[-1]*(1-s_(b*1.6)))); xs.append(.20)
Vl=list(np.maximum.accumulate(Vl)); nE=len(FR); R=FR[-1]; c0=R[:,:2].mean(0)
pen=[float(sdf(FR[k]+[back[k],0,0]).min()) for k in range(N1,nE)]; print('exit frames',nE,'deepest overlap mm',-1000*min(pen),'at',int(np.argmin(pen)))
G=GR['a']; g=dict(V=[],L=[],B=[],H=[],zmin=[],wl=[],wb=[]); GF=[]; Zf=json.load(open(OUT+'whole_geom.json')); idx=list(range(len(G))); full=M['V'].copy(); H_=Zf['forms']['Feeler']['hull']; full[:,2]+=Zf['water_z']-float(np.interp(Zf['forms']['Feeler']['mass_kg'],H_['L'],H_['z']))
def yaw(x): y=x[:,:2]-x[:,:2].mean(0); c=y.T@y; return 0.5*np.arctan2(2*c[0,1],c[0,0]-c[1,1])
def turn(x,a): c,s=np.cos(a),np.sin(a); y=x-np.r_[x[:,:2].mean(0),0]; return np.stack([c*y[:,0]+s*y[:,1],-s*y[:,0]+c*y[:,1],y[:,2]],1)
psi=yaw(R); print('turned at the start, degrees',np.degrees(psi),'and later',[round(float(np.degrees(yaw(G[k]))),1) for k in idx[::8]])
for k in idx+['full']:
    x=full if k=='full' else turn(G[k],yaw(G[k]))
    if k!='full':
        e=len(idx)-1-k
        if e<9: w9=s_(e/9); x=x*w9+full*(1-w9)                                                                   # the last frames meet the exact form
    GF.append(x); w=x[:,2]<max(.0805,x[:,2].min()+.01); g['V'].append(volume(x,T)); g['L'].append(np.ptp(x[:,0])); g['B'].append(np.abs(x[:,1]).max()); g['H'].append(x[:,2].max()-x[:,2].min()); g['zmin'].append(x[:,2].min()); g['wl'].append(np.abs(x[w,0]).max()); g['wb'].append(np.abs(x[w,1]).max())
g['V']=list(np.maximum.accumulate(g['V'])); Q=5e-5; q=np.round(np.array([f[keep] for f in FR+GF])/Q).astype(np.int32); d=np.diff(q,axis=0,prepend=0); assert np.abs(d).max()<32768
d=np.ascontiguousarray(d.astype('<i2').transpose(0,2,1)); raw=d.view(np.uint8).reshape(-1,2).T.copy().tobytes(); z=gzip.compress(raw,9); open(OUT+'fold.bin','wb').write(z); print('bytes',len(raw),len(z))
r=lambda a,k=4:[round(float(v),k) for v in a]; out=[float((f[:,0]+b>.281).mean()) for f,b in zip(FR,back)]
J=dict(kind='soft sheet',nu=(NU+1)//2,nv=NV//2,n=len(keep),frames=nE,grown=len(GF),q=Q,phase=phase,back=r(back),valve=[r(f[n-2]) for f in FR],out=r(out,3),F_N=[0]*nE,V_L=r(Vl,2),p_Pa=[0]*nE,floor=r(flz),bed=r(bd),crest=r(xs),end=[round(float(c0[0]),4),round(float(c0[1]),4),0,round(float(psi),4)],pen_mm=round(-1000*min(pen),1),mu=.05,mass_kg=round(W0,3),lip=[.272,LZ],grow={k:r(v) for k,v in g.items()},V0=round(g['V'][0],2),VF=round(g['V'][-1],2),strain=0)
json.dump(J,open(OUT+'fold.json','w'),separators=(',',':')); print({k:J[k] for k in ('frames','grown','end','pen_mm','V0','VF')}, 'L',r(g['L'])[::8],'B',r(g['B'])[::8],'H',r(g['H'])[::8]); print('floor',J['floor'][:10],'bed',J['bed'][::6],'crest',J['crest'][::6],'V',J['V_L'][::6],'out',J['out'][::6])
