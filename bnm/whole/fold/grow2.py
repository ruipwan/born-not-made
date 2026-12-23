"""growing up of the bud: the bonds let go little by little, the air follows. grow2.py src.npz tag Tgrow FE0 Pa"""
from run import *
import sys
src,tag=sys.argv[1:3]; TG,F0,PA=[float(v) for v in sys.argv[3:6]]; M=raft(build(GAM=68)); n=len(M['V']); T=M['T']; d=np.load(src); x=d['x'].copy(); m=d['m']; tp=d['tp']
c=x[:,:2].mean(0); x[:,:2]-=c; V0=volume(x,T); VF=volume(M['V'],T); print('V0',V0,'VF',VF,'centre',c)
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp)
W=dict(self=0.0082,kc=.2,kf=1.4e-3,mu=.2,inner=0.45,floorz=-0.015,wz=0.0805,wdens=1000,g=9.81,kr=5,fl=.62,fg=.32)
S=[dict(t=0,p=0,h=.003,Vt=-PA,fe=F0,damp=2.5,**W),dict(t=1.5),dict(t=1.5+TG*.8,fe=.97,p=200,h=.005),dict(t=1.51+TG*.8,Vt=VF*.96),dict(t=1.5+TG,Vt=VF*1.004,fe=1.02,p=2500,h=.0145,self=.0052),dict(t=2.5+TG,p=5000),dict(t=4+TG)]
sched(tag+'.sc',2.5e-4,(TG+4)/64,S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,c=c,log=o)
