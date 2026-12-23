"""growing up: the same body on open water, the own small pump fills the closed hollow (volume), at the end the wall itself. grow.py src.npz tag Tgrow"""
from run import *
import sys
src,tag=sys.argv[1:3]; TG=float(sys.argv[3]); M=raft(build()); n=len(M['V']); T=M['T']; d=np.load(src); x=d['x'].copy(); m=d['m']; tp=d['tp']
c=x[:,:2].mean(0); x[:,:2]-=c; V0=volume(x,T); VF=volume(M['V'],T); print('V0',V0,'VF',VF,'centre',c)
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp)
W=dict(self=0.0082,kc=.2,kf=1.4e-3,mu=.2,inner=0.45,floorz=-0.015,wz=0.0805,wdens=1000,g=9.81,kr=5)
S=[dict(t=0,p=0,h=0.003,Vt=V0,damp=2.5,**W),dict(t=.5),dict(t=.5+TG*.75,Vt=V0+(VF-V0)*.82,p=300,h=.006),dict(t=.5+TG,Vt=VF*1.004,p=2500,h=.0145,self=.0052),dict(t=1.5+TG,p=5000),dict(t=3.0+TG)]
sched(tag+'.sc',2.5e-4,(TG+3)/64,S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,c=c,log=o)
