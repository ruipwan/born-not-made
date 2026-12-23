"""writes fold.json and fold.bin for the Whole page. export.py unfold.npz tow.npz tow.log-in-npz grow.npz
 every second station and every second point round the ring (all creases stay), int16, difference to the frame before, gzip"""
from run import *
import sys,gzip,json
from place import sdf
from cross import crossings
P,S,GR=[np.load(f) for f in sys.argv[1:4]]; M=raft(build()); T=M['T']; NU,NV=M['NU'],M['NV']; n=NU*NV+2; W0=float(P['m'].sum()); W_=W0*9.81; OUT='/home/claude/born-not-made/simulator/whole/'
keep=np.r_[(np.arange(0,NU,2)[:,None]*NV+np.arange(0,NV,2)[None]).ravel(),NU*NV,NU*NV+1]
pin=P['pin']==1; FR=[]; phase=[]; back=[]; Vl=[]; pr=[]; F=[]
BOX=np.array([[-.165,-.076,.014],[.006,.076,.081]])                                  # the printed pack in the gel
pin=S['pin']==1; s_=lambda u: np.clip(u,0,1)**2*(3-2*np.clip(u,0,1)); A=P['a']; B=S['a']; k0=1; N1=6; import re
FA=[float(v) for v in re.findall(r'arm ([0-9.]+) N',str(S['log']))]
X=A[k0]; lo,hi=np.percentile(X,[.5,99.5],axis=0)
for k in range(N1): w=s_(k/N1); Y=BOX[0]+(np.clip(X,lo-.004,hi+.004)-lo)/(hi-lo)*(BOX[1]-BOX[0]); FR.append(Y*(1-w)+X*w); phase.append(0); back.append(0); Vl.append(5*w); F.append(0)      # out of the pack: drawn, not computed
for k in range(k0,len(A)): FR.append(A[k]); phase.append(0); back.append(0); Vl.append(volume(A[k],T)); F.append(0)
for k in range(1,len(B)): FR.append(B[k]); phase.append(1); back.append(0); Vl.append(volume(B[k],T)); F.append(FA[k])
R=[B[-1]]
for b in np.linspace(0,1,7)[1:]: FR.append(R[-1].copy()); phase.append(2); back.append(float(.199*s_(b))); Vl.append(volume(R[-1],T)); F.append(0)
nE=len(FR); c0=R[-1][:,:2].mean(0)
pen=[]
for k in range(nE):
    if k<N1: continue
    pen.append(float(sdf(FR[k]+[back[k],0,0]).min()))
print('exit frames',nE,'deepest overlap mm',-1000*min(pen))
G=GR['a']; g=dict(V=[],L=[],B=[],H=[],zmin=[],wl=[],wb=[]); GF=[]
Zf=json.load(open(OUT+'whole_geom.json')); 
idx=list(range(0,len(G))); full=M['V'].copy(); 
H_=Zf['forms']['Feeler']['hull']; fz=Zf['water_z']-float(np.interp(Zf['forms']['Feeler']['mass_kg'],H_['L'],H_['z'])); print('full form floats at z',fz)
full[:,2]+=fz
def yaw(x): y=x[:,:2]-x[:,:2].mean(0); c=y.T@y; return 0.5*np.arctan2(2*c[0,1],c[0,0]-c[1,1])
def turn(x,a): c,s=np.cos(a),np.sin(a); y=x-np.r_[x[:,:2].mean(0),0]; return np.stack([c*y[:,0]+s*y[:,1],-s*y[:,0]+c*y[:,1],y[:,2]],1)
psi=yaw(R[-1]); print('turned at the start, degrees',np.degrees(psi),'and later',[round(float(np.degrees(yaw(G[k]))),1) for k in idx[::8]])
for k in idx+['full']:
    x=full if k=='full' else turn(G[k],yaw(G[k]))
    if k!='full' : 
        e=len(idx)-1-k                                                               # the last frames meet the exact form
        if e<9: w9=s_(e/9); x=x*w9+full*(1-w9)
    GF.append(x); w=x[:,2]<max(.0805,x[:,2].min()+.01); g['V'].append(volume(x,T)); g['L'].append(np.ptp(x[:,0])); g['B'].append(np.abs(x[:,1]).max()); g['H'].append(x[:,2].max()-x[:,2].min()); g['zmin'].append(x[:,2].min()); g['wl'].append(np.abs(x[w,0]).max()); g['wb'].append(np.abs(x[w,1]).max())
g['V']=list(np.maximum.accumulate(g['V']))
Q=5e-5; allf=np.array([f[keep] for f in FR+GF]); q=np.round(allf/Q).astype(np.int32); d=np.diff(q,axis=0,prepend=0); assert np.abs(d).max()<32768, np.abs(d).max()
d=np.ascontiguousarray(d.astype('<i2').transpose(0,2,1)); by=d.view(np.uint8).reshape(-1,2).T.copy(); raw=by.tobytes(); z=gzip.compress(raw,9); open(OUT+'fold.bin','wb').write(z); print('bytes',len(raw),len(z))
valve=[[float(v) for v in f[pin].mean(0).round(4)] for f in FR]; r=lambda a,k=4:[round(float(v),k) for v in a]
xf=np.array([f[:,0].mean() for f in FR]); out=[float((f[:,0]+b>.281).mean()) for f,b in zip(FR,back)]
J=dict(kind='soft sheet',nu=(NU+1)//2,nv=NV//2,n=len(keep),frames=nE,grown=len(GF),q=Q,phase=phase,back=r(back),valve=valve,out=r(out,3),F_N=r(F,2),V_L=r(Vl,2),p_Pa=[0]*nE,end=[round(float(c0[0]),4),round(float(c0[1]),4),0,round(float(psi),4)],pen_mm=round(-1000*min(pen),1),mu=.2,mass_kg=round(W0,3),rod_m=.85,lip=[.281,.104],grow={k:r(v) for k,v in g.items()},V0=round(g['V'][0],2),VF=round(g['V'][-1],2),strain=0)
json.dump(J,open(OUT+'fold.json','w'),separators=(',',':')); print({k:J[k] for k in ('frames','grown','end','pen_mm','V0','VF')}, 'L',r(g['L'])[::8],'B',r(g['B'])[::8],'H',r(g['H'])[::8])
