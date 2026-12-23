from run import *
import sys
src,tag=sys.argv[1:3]; M=build(); n=len(M['V']); x=(np.load(src.split(':')[0])['a'][int(src.split(':')[1])] if ':' in src else np.load(src)['x']); m=masses(M); tp=dihedral(x,M['H'])
x=x-[0,0,x[:,2].min()-0.03]; write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp)
W=dict(self=0.0052,kc=float(sys.argv[3]),kf=1.4e-3,mu=.3,inner=0.02,floorz=-0.015,wz=0.0805)
T=M['T']; V0=np.einsum('ij,ij->i',x[T[:,0]],np.cross(x[T[:,1]],x[T[:,2]])).sum()/6*1e3; print('V0',V0)
sched(tag+'.sc',4e-4,0.5,[dict(t=0,p=0,h=0.003,Vt=V0,g=0,wdens=0,damp=10,**W),dict(t=0.5,Vt=V0),dict(t=2,Vt=V0,g=9.81,wdens=1000,damp=6),dict(t=3,Vt=V0*1.1,p=300,h=0.006,damp=2),dict(t=12,Vt=70,p=300,h=0.006),dict(t=14,Vt=77,p=3000,h=0.0145)])
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a)
