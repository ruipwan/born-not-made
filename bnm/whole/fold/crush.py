"""air out, and pressed together inside the head of the parent, down to a small pack: the state from which the birth starts"""
from run import *
import sys
tag=sys.argv[1]; M=build(); n=len(M['V']); x=np.load('f10.npz')['x']; m=masses(M); tp=dihedral(x,M['H']); T=M['T']
x=x+[0.215-(x[:,0].min()+x[:,0].max())/2,0,0.112-x[:,2].min()]; print('start x',x[:,0].min(),x[:,0].max(),'z',x[:,2].min(),x[:,2].max(),'V',volume(x,T))
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp,headsdf())
X0,X1,Y1,Z1=[float(v) for v in sys.argv[2].split(',')]
sched(tag+'.sc',3e-4,0.5,[dict(t=0,p=0,h=.003,g=3,damp=6,kc=.2,kf=1.4e-3,inner=.05,mu=.05,self=.0052,headon=1,Vt=0,b0=-.25,b1=.61,by=.17,bz=.42,floorz=-.013),
  dict(t=4,b0=X0,b1=.36,by=.13,bz=.30),dict(t=9,b0=X0,b1=X1,by=Y1,bz=Z1),dict(t=10.5)])
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o[-1500:]); np.savez(tag+'.npz',a=a,x=a[-1],tp=tp,m=m)
