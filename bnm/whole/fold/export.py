"""writes fold.json and fold.bin for the Whole page. export.py press.npz grow.npz
 every second station and every second point round the ring (all creases stay), int16, difference to the frame before, gzip"""
from run import *
import sys,gzip,json
from place import sdf
from cross import crossings
P,GR=[np.load(f) for f in sys.argv[1:3]]; M=raft(build()); T=M['T']; NU,NV=M['NU'],M['NV']; n=NU*NV+2; W0=float(P['m'].sum()); W_=W0*9.81; OUT='/home/claude/born-not-made/simulator/whole/'
keep=np.r_[(np.arange(0,NU,2)[:,None]*NV+np.arange(0,NV,2)[None]).ravel(),NU*NV,NU*NV+1]
pin=P['pin']==1; FR=[]; phase=[]; back=[]; Vl=[]; pr=[]; F=[]
R=P['a'][::-1]; 
pack=R[0]; BOX=np.array([[-.165,-.076,.014],[.006,.076,.081]])                        # the printed pack in the gel
lo,hi=np.percentile(pack,[.5,99.5],axis=0); PB=BOX[0]+(np.clip(pack,lo-.004,hi+.004)-lo)/(hi-lo)*(BOX[1]-BOX[0])
def sub(x,back=0,hin=.103):                                                         # lift of the water, N
    c=x[T].mean(1); lev=np.where(c[:,0]+back<.27,hin,.0805); nn=np.cross(x[T[:,1]]-x[T[:,0]],x[T[:,2]]-x[T[:,0]])/2; return float((np.where(c[:,2]<lev,lev-c[:,2],0)*-nn[:,2]).sum()*1000*9.81)
def rest(x,hin=.103):                                                               # the height at which the pack floats or lies: no overlap with the head over 1 mm, lift no more than the weight
    a,b=-.12,.12
    for _ in range(22):
        m=(a+b)/2; y=x+[0,0,m]; s=sdf(y[::3]).min(); lift=sub(y,0,hin)
        if s<.0015 or lift>W_ or y[:,2].min()<-.013: a=m
        else: b=m
    y=x+[0,0,b]; return b,max(0.,W_-sub(y,0,hin))
s_=lambda u: np.clip(u,0,1)**2*(3-2*np.clip(u,0,1)); NP0=20; xs=float(pack[pin,0].mean()); z0=[]
px=[]; N1=6
xc0=-.165-(pack[:,0].min()-0)                                                       # first the pack swells where it lies, then it is pushed
for k in range(NP0):
    u=k/(NP0-1); w=s_(k/N1); mv=max(0,(k-N1)/(NP0-1-N1)); X=pack+[xc0*(1-mv),0,0]; X[:,0]=np.maximum(X[:,0],-9); px.append((w,mv,X))
zz=[]; ap=[]
for w,mv,X in px: b,a_=rest(X); zz.append(b); ap.append(a_)
zz[-1]=min(zz[-1],0) if abs(zz[-1])<.004 else zz[-1]; zz=np.array(zz); zf=zz.copy()
for k in range(NP0):
    w,mv,X=px[k]; Y=X+[0,0,zf[k]]; Y=PB*(1-w)+Y*w; FR.append(Y); phase.append(0); back.append(0); Vl.append(volume(Y,T)*0+5*w); pr.append(0)
    sl=max(0,(zf[min(k+1,NP0-1)]-zf[max(k-1,0)])/max(1e-3,px[min(k+1,NP0-1)][2][0,0]-px[max(k-1,0)][2][0,0])) if mv>0 else 0; F.append((.2*ap[k]+sl*ap[k]) if mv>0 else 0)
print('path z',zf.round(4),'app weight',np.round(ap,1),'F',np.round(F,2))
dz=zf[-1]                                                                            # the small step from the path to the first computed frame fades out
nR=len(R)
for k in range(1,nR): f=max(0,1-k/6); FR.append(R[k]+[0,0,dz*f]); phase.append(1); back.append(0); Vl.append(volume(R[k],T)); F.append(0)
for b in np.interp(np.linspace(0,1,7)[1:],[0,1],[0,1]): FR.append(R[-1].copy()); phase.append(2); back.append(float(.199*s_(b))); Vl.append(volume(R[-1],T)); F.append(0)
nE=len(FR); c0=R[-1][:,:2].mean(0)
pen=[]
for k in range(nE):
    if phase[k]==0 and px[k][0]<1: continue
    pen.append(float(sdf(FR[k]+[back[k],0,0]).min()))
print('exit frames',nE,'deepest overlap mm',-1000*min(pen))
G=GR['a']; g=dict(V=[],L=[],B=[],H=[],zmin=[],wl=[],wb=[]); GF=[]
Zf=json.load(open(OUT+'whole_geom.json')); 
idx=list(range(0,len(G))); full=M['V'].copy(); 
import subprocess; fz=float(subprocess.run(['node','-e',"const fs=require('fs');const W=require('%swhole_core.js');W.G=JSON.parse(fs.readFileSync('%swhole_geom.json'));console.log((W.floatZ1||W.floatZ)('Feeler',1))"%(OUT,OUT)],capture_output=True,text=True).stdout or 'nan'); print('full form floats at z',fz)
full[:,2]+=fz
for k in idx+['full']:
    x=full if k=='full' else G[k]-np.r_[G[k][:,:2].mean(0),0]
    if k!='full' : 
        e=len(idx)-1-k                                                               # the last frames meet the exact form
        if e<5: x=x*(e/5)+full*(1-e/5)
    GF.append(x); w=x[:,2]<.0805; g['V'].append(volume(x,T)); g['L'].append(np.ptp(x[:,0])); g['B'].append(np.abs(x[:,1]).max()); g['H'].append(x[:,2].max()-x[:,2].min()); g['zmin'].append(x[:,2].min()); g['wl'].append(np.abs(x[w,0]).max()); g['wb'].append(np.abs(x[w,1]).max())
g['V']=list(np.maximum.accumulate(g['V']))
Q=5e-5; allf=np.array([f[keep] for f in FR+GF]); q=np.round(allf/Q).astype(np.int32); d=np.diff(q,axis=0,prepend=0); assert np.abs(d).max()<32768, np.abs(d).max()
d=d.astype('<i2').transpose(0,2,1); by=d.view(np.uint8).reshape(-1,2).T.copy(); raw=by.tobytes(); z=gzip.compress(raw,9); open(OUT+'fold.bin','wb').write(z); print('bytes',len(raw),len(z))
valve=[[float(v) for v in f[pin].mean(0).round(4)] for f in FR]; r=lambda a,k=4:[round(float(v),k) for v in a]
xf=np.array([f[:,0].mean() for f in FR]); out=[float((f[:,0]+b>.281).mean()) for f,b in zip(FR,back)]
J=dict(kind='soft sheet',nu=(NU+1)//2,nv=NV//2,n=len(keep),frames=nE,grown=len(GF),q=Q,phase=phase,back=r(back),valve=valve,out=r(out,3),F_N=r(F,2),V_L=r(Vl,2),p_Pa=[0]*nE,end=[round(float(c0[0]),4),round(float(c0[1]),4),0,0],pen_mm=round(-1000*min(pen),1),mu=.2,mass_kg=round(W0,3),rod_m=.35,lip=[.281,.104],grow={k:r(v) for k,v in g.items()},V0=round(g['V'][0],2),VF=round(g['V'][-1],2),strain=0)
json.dump(J,open(OUT+'fold.json','w'),separators=(',',':')); print({k:J[k] for k in ('frames','grown','end','pen_mm','V0','VF')}, 'L',r(g['L'])[::8],'B',r(g['B'])[::8],'H',r(g['H'])[::8])
