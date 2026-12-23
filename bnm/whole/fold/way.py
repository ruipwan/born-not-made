"""the way out in three runs.
 out  : the folded newborn lies on the open water before the port, the stern held by the cord of arm C past the lip (0.384 m)
 press: the same body pressed together into a small pack at the port, air out, the raft last. Played backwards this is the unfolding
 leave: from 'out' the parent backs away 0.199 m; the rod lets go; friction at the lip, drag of the water"""
from run import *
import sys
job,src,tag=sys.argv[1:4]; M=raft(build()); n=len(M['V']); T=M['T']; NV=M['NV']; d=np.load(src); x=d['x'].copy(); m=d['m']; tp=d['tp']
pin=np.zeros(n,int); pin[:2*NV]=1; pin[NV*M['NU']]=1; XE=.384
B=dict(p=0,h=.003,kc=.2,kf=1.4e-3,inner=.15,mu=.2,self=.0082,headon=1,floorz=-.015,wz=.0805,hin=.095,wdens=1000,g=9.81,damp=2.5,kr=5)
back=lambda t:0*t; fd=.25
if job=='out':
    x[:,0]+=XE-x[pin==1,0].mean(); V=volume(x,T); S=[dict(t=0,Vt=V,tx=XE,ty=0,tz=.112,pull=4.9,**B),dict(t=4)]
if job=='press':
    V=volume(x,T); X1=x[:,0].max(); Y=np.abs(x[:,1]).max(); Z=x[:,2].max(); PB=[float(v) for v in sys.argv[4].split(',')]     # x end, half width, top, litres
    S=[dict(t=0,Vt=V,tx=XE,ty=0,tz=.112,pull=20,b0=XE-.012,b1=X1+.01,by=Y+.01,bz=Z+.01,**{**B,'inner':.2,'mu':.05,'damp':4,'wdens':0,'floorz':.0595}),dict(t=.3),dict(t=5,Vt=V*.42,b1=XE+(X1-XE)*.7,by=Y*.8,bz=Z,kr=2),dict(t=10,Vt=PB[3],b1=PB[0],by=PB[1],bz=PB[2],kr=.05),dict(t=11)]
if job=='leave':
    tk=float(sys.argv[4]); V=volume(x,T); BK=.199; S=[dict(t=0,Vt=V,tx=XE,ty=0,tz=.112,pull=4.9,**{**B,'damp':.6}),dict(t=.2),dict(t=.21,pull=0,vback=BK/tk),dict(t=.21+tk,back=BK,vback=BK/tk),dict(t=.22+tk,vback=0),dict(t=.22+tk+2.5)]; back=lambda t: np.interp(t,[.21,.21+tk],[0,BK]); fd=.1
if job=='push':                                                                     # the pack floats in the gel of the head, the cord pushes the stern over the lip
    xr=M['V']; pin=np.zeros(n,int); pin[(M['rr']<1.0)&(xr[:,0]<-0.115)]=1; XR=.55                # the cord stands against the stern edge of the raft
    sh=-.52; x[:,0]+=sh; x[:,2]+=.012; xs=float(x[pin==1,0].mean()); V=volume(x,T); tk=float(sys.argv[4]); D={**B,'kr':.05,'inner':.45,'hin':.103}
    S=[dict(t=0,Vt=V,tx=xs,ty=0,tz=-9,pull=0,**D),dict(t=1.,kr=5,Vt=7),dict(t=4.5,Vt=19.9),dict(t=5,tx=-.10,pull=4.9),dict(t=5+tk,tx=XR,hin=.09),dict(t=6+tk)]; fd=.2
if job=='tow':                                                                      # the cord goes in at the stern, through the hollow, to the bow edge of the raft and takes it along: pulled, not pushed
    xr=M['V']; pin=np.zeros(n,int); pin[(M['rr']<1.0)&(xr[:,0]>0.115)]=1; XR=.88; xs=float(x[pin==1,0].mean()); V=volume(x,T); tk=float(sys.argv[4])
    S=[dict(t=0,Vt=V,tx=xs,ty=0,tz=.10,pull=4.9,**{**B,'inner':.45,'hin':.103}),dict(t=.6,tz=.125),dict(t=.6+tk*.35,tx=xs+(XR-xs)*.35,tz=.125),dict(t=.6+tk*.6,tx=xs+(XR-xs)*.6,tz=.085),dict(t=.6+tk,tx=XR,tz=.08,hin=.09),dict(t=.61+tk,pull=0),dict(t=1.6+tk)]; fd=.2
write(tag+'.in',M,x,0*x,m,pin,tp,headsdf()); sched(tag+'.sc',3e-4,fd,S); print('V',V,'box',np.ptp(x,axis=0),x.min(0),x.max(0),flush=True)
np.savez(tag+'_b.npz',back=back(np.arange(400)*fd))
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,x=a[-1],tp=tp,m=m,pin=pin,back=back(np.arange(len(a))*fd),log=o)
from cross import crossings
print([(k,crossings(a[k],T,M['ed'])[0],round(volume(a[k],T),1)) for k in range(0,len(a),max(1,len(a)//6))])
