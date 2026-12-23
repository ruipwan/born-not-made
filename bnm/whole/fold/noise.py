from run import *
import run,sys
M=raft(build()); n=len(M['V']); T=M['T']; a=np.fromfile('h2.out',np.float32).reshape(-1,n,3); x=a[24]; d=np.load('o3.npz'); m=d['m']; tp=d['tp']; V=volume(x,T); write('nz.in',M,x,0*x,m,np.zeros(n,int),tp)
W=dict(p=0,h=.004,damp=2.5,Vt=V,self=.0082,kc=.2,kf=1.4e-3,mu=.2,inner=.12,floorz=-.015,wz=.0805,wdens=1000,g=9.81,kr=5)
for name,c in dict(base={},nowall=dict(),p200=dict(p=200),noself=dict(self=0),noVt=dict(Vt=0),nowater=dict(wdens=0,g=0),kf0=dict(kf=0),inner0=dict(inner=0),inner3=dict(inner=.4),kc0=dict(kc=0,kr=0),dt2=dict(dt=2e-4)).items():
    if len(sys.argv)>1 and name not in sys.argv[1].split(','): continue
    q=dict(W); q.update({k:v for k,v in c.items() if k!='dt'}); sched('nz.sc',c.get('dt',4e-4),.1,[dict(t=0,**q),dict(t=.4)]); o,_,_=go('nz.in','nz.sc','nz.out',n); l=o.strip().split('\n')[-1]; print(name,l[l.index('Ek'):l.index('pairs')],flush=True)
