"""the way out: the raft under the pod is full, arm C pushes at its stern edge with the rod (0.147 m of reach and 0.120 m of rod, limited force), the parent backs away. Everything else is computed.
birth.py tag src.npz V1 V2 tpush"""
from run import *
import sys
tag,src=sys.argv[1:3]; V1,V2=float(sys.argv[3]),float(sys.argv[4]); tb=float(sys.argv[5]); M=raft(build()); n=len(M['V']); T=M['T']; NV=M['NV']; d=np.load(src); x=d['x']; m=d['m']; tp=d['tp']
pin=np.zeros(n,int); xr=M['V']; pin[(M['rr']<1.0)&(xr[:,0]<-0.115)]=1; print('pushed points',pin.sum()); xs=float(x[pin==1,0].mean()); print('V0',volume(x,T),'stern',x[pin==1].mean(0))
write(tag+'.in',M,x,0*x,m,pin,tp,headsdf()); XE=0.147+0.120; BACK=0.199; tk=4.; te=2.5
B=dict(p=0,h=.003,kc=.2,kf=1.4e-3,inner=.15,mu=.2,self=.0082,headon=1,floorz=-.015,wz=.0805,hin=.103,kr=5,wdens=1000,g=9.81,damp=2.5)
S=[dict(t=0,Vt=V1,tx=xs,ty=0,tz=-9,pull=4.9,**B),dict(t=.3),dict(t=tb,Vt=V2,tx=XE,hin=.09),dict(t=tb+.01,pull=0,back=0,vback=BACK/tk),dict(t=tb+tk,back=BACK,vback=BACK/tk),dict(t=tb+tk+.01,vback=0),dict(t=tb+tk+te)]
fd=0.2; sched(tag+'.sc',4e-4,fd,S); tt=np.arange(0,tb+tk+te+fd,fd); back=np.interp(tt,[0,tb,tb+tk,99],[0,0,BACK,BACK]); np.savez(tag+'_b.npz',back=back)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,x=a[-1],v=v,back=back[:len(a)],pin=pin,tp=tp,m=m,log=o)
from cross import crossings
for k in range(0,len(a),8): print(k,'crossings',crossings(a[k],T,M['ed'])[0],'V',round(volume(a[k],T),2))
