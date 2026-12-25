"""the way out of the open newborn. The bud lies in the gel; air goes into its wall only; it floats, the bow shows first; a soft push at the lower lip of its rear opening leads it up the side of the bowl.
oway.py bud.npz TAG MU SECONDS XEND FE [T0]"""
import sys,os
src,tag=sys.argv[1:3]; MU,TK,XB,FE=[float(v) for v in sys.argv[3:7]]; H1=float(os.environ.get('H1','.0055')); PMAX=float(os.environ.get('PMAX','3'))
d0=np=None
import numpy as np
d=np.load(src); os.environ['FG0']=str(float(d['FG'])); os.environ['FL0']=str(float(d['FL'])); FG=float(d['FG'])
from omesh import *
M=raft(build()); n=len(M['V']); T=M['T']; xp=d['x'].copy(); m=masses(M); tp=dihedral(xp,M['H'])
R=xp.reshape(NU,NV,3).mean(1); c=R.mean(0); y=R[:,:2]-c[:2]; yw=.5*np.arctan2(2*(y[:,0]*y[:,1]).sum(),(y[:,0]**2).sum()-(y[:,1]**2).sum()); co,si=np.cos(yw),np.sin(yw); x=xp-c; x=np.stack([co*x[:,0]+si*x[:,1],-si*x[:,0]+co*x[:,1],x[:,2]],1)
lift=float(os.environ.get('LIFT','.030')); x[:,0]+=float(os.environ.get('XMAX','.318'))-x[:,0].max(); x[:,2]+=lift-x[:,2].min()
from scipy.ndimage import map_coordinates
Dh,hb=headsdf(); sdf=lambda P: map_coordinates(Dh,[(P[:,0]-hb[0])/hb[3],np.abs(P[:,1])/hb[3],(P[:,2]-hb[2])/hb[3]],order=1,mode='nearest')
while sdf(x).min()<.004: x[:,2]+=.002
print('start box',x.min(0).round(3),x.max(0).round(3),'free',sdf(x).min().round(4))
uu,vv=np.divmod(np.arange(n),NV); vs=np.minimum(vv,NV-vv); pin=((uu<=6)&(vs<=20)).astype(int); pin[(pin==1)&(x[:,1]<x[pin==1,1].mean())]=2; x0=float(x[pin>0,0].mean()); print('hand at',x0,'z',x[pin>0,2].mean().round(3),'n',(pin>0).sum())
xp=x.copy()                                   # the tight folded form, in its place
if os.environ.get('START'): x=np.load(os.environ['START'])['x'].astype(float); x0=float(x[pin>0,0].mean()); print('starts as printed, pressed under the gel',x.min(0).round(3),x.max(0).round(3),'hand',round(x0,3))
B=dict(kc=float(os.environ.get('KC','.2')),kf=1.4e-3,inner=.3,mu=MU,self=.0060,headon=1,floorz=-.015,wz=.0805,hin=.103,wdens=1000,g=9.81,damp=2.5,kr=5,b0=-9,b1=9,by=0,bz=9,fl=float(os.environ.get('RATE','.35')),Vt=0,lb=0,hm=float(os.environ.get('HM','.0145')))
T0=float(os.environ.get('T0','2.2')); HF=float(os.environ.get('HF','.0070'))
S=[dict(t=0,p=2000,h=.0024,fg=1,fe=FE,tx=x0,ty=0,tz=-9,pull=.5,**B),dict(t=T0,h=HF,p=5000),dict(t=T0+.3),dict(t=T0+.3+TK*.5,tx=x0+(XB-x0)*.5,pull=PMAX),dict(t=T0+.3+TK,tx=XB,lb=.2),dict(t=T0+.8+TK),dict(t=T0+.81+TK,pull=0),dict(t=T0+float(os.environ.get('TE','3'))+TK)]
if os.environ.get('STOP'): S=[r for r in S if r['t']<=float(os.environ['STOP'])]
if os.environ.get('RESUME'):                                          # goes on from a frame of an earlier run: RESUME=w12:36
    r,k=os.environ['RESUME'].split(':'); k=int(k); FD=.2; tr=float(open(r+'.sc').read().split()[2])+k*FD; b_=np.fromfile(r+'.out',np.float32).reshape(-1,n,3); x=b_[k].astype(float); v0=(b_[k+1]-b_[k-1])/(2*FD); fu_=np.fromfile(r+'.out.fu',np.float32).reshape(-1,2,141)[k,0]; np.savetxt(tag+'.fu0',fu_); os.environ['FU0']=tag+'.fu0'
    xp=np.fromfile(r+'.in',np.float32)[-3*n:].reshape(n,3).astype(float); full=[]; c_={}
    for q_ in S: c_.update(q_); full.append(dict(c_))
    i_=max(j for j,q_ in enumerate(full) if q_['t']<=tr); a_,b2=full[i_],full[min(i_+1,len(full)-1)]; u_=(tr-a_['t'])/max(b2['t']-a_['t'],1e-9); S=[{**{q_:a_[q_]+(b2[q_]-a_[q_])*u_ for q_ in a_},'t':tr}]+full[i_+1:]
    if os.environ.get('VQ0'): os.environ['VQ']=os.environ['VQ0']
else: v0=0*x
write(tag+'.in',M,x,v0,m,pin,tp,headsdf(),xp); sched(tag+'.sc',3e-4,.2,S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n) if not os.environ.get('DRYRUN') else ('',np.zeros((1,n,3)),0); open(tag+'.log','w').write(o); print('\n'.join(l[:330] for l in o.splitlines()[::4])); np.savez(tag+'.npz',a=a,x=a[-1],xp=xp,tp=tp,m=m,pin=pin,FG=FG,FL=float(d['FL']))
