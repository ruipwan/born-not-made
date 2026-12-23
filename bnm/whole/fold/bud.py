"""the bud: folds the full form to a small narrow bundle. The folds go into their print angles while the bonds draw the seams together, the air goes out. bud.py TAG GAM TH fg fl litres"""
import os; os.environ.setdefault('RAFT','.045,.045')
from run import *
import sys
tag=sys.argv[1]; GAM,TH,FG,FL,V1=[float(v) for v in sys.argv[2:7]]
M=raft(build(GAM=GAM)); n=len(M['V']); al,ac,Sr,Lr,H=miura(0.043,M['row']/math.sin(math.radians(GAM)),GAM,TH); c=M['cr']; tp=dihedral(M['V'],M['H']); tp[c==1]=al; tp[c==-1]=-al; tp[c==2]=-ac*.8; tp[c==-2]=ac*.8
s_=lambda z: np.clip(z,0,1)**2*(3-2*np.clip(z,0,1)); NV=M['NV']; g=M['gir']; fa=np.r_[np.repeat(.3+.7*s_((g-.3)/.5),NV),.3,.3]*np.r_[s_((M['rr']-1)/.7)]
e=M['H'][:,:2]; k=(np.abs(c)>0)&(c!=9); r0=dihedral(M['V'],M['H']); tp[k]=r0[k]+(tp[k]-r0[k])*np.minimum(fa[e[k,0]],fa[e[k,1]])
m=np.full(n,1.1/n); V0=volume(M['V'],M['T']); write(tag+'.in',M,M['V'],0*M['V'],m,np.zeros(n,int),tp)
D=dict(kc=.8,damp=4,self=.0082,inner=.15,mu=0,kf=.02,kr=5,fl=FL,fo=1)                # fo 1: all rings alike; the girth share fe goes 1 -> FG, the length share follows it down to FL
sched(tag+'.sc',4e-4,.5,[dict(t=0,fold=0,fg=1,fe=1,Vt=V0,**D),dict(t=6,fold=1,fg=FG,fe=FG,Vt=V1),dict(t=7.5,kc=.4),dict(t=8)])
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o[-500:]); x=a[-1]; np.savez(tag+'.npz',x=x,a=a,tp=tp); print('box',np.ptp(x,axis=0).round(3),'V',volume(x,M['T']))
