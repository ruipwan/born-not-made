"""the way out in three runs.
 out  : the folded newborn lies on the open water before the port, the stern held by the cord of arm C past the lip (0.384 m)
 press: the same body pressed together into a small pack at the port, air out, the raft last. Played backwards this is the unfolding
 leave: from 'out' the parent backs away 0.199 m; the rod lets go; friction at the lip, drag of the water"""
from run import *
import sys
job,src,tag=sys.argv[1:4]; M=raft(build(GAM=float(__import__('os').environ.get('GAM','65')))); n=len(M['V']); T=M['T']; NV=M['NV']; d=np.load(src); x=d['x'].copy(); m=d['m'] if 'm' in d.files else masses(M); tp=d['tp']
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
if job=='air':                                                                      # the pack floats in the gel of the head; air: the raft first, then the hollow. Behind it stands the arm (soft wall at x -0.285)
    sh=-.52; x[:,0]+=sh; x[:,2]+=.012; V=volume(x,T); D={**B,'kr':.05,'inner':.45,'hin':.103,'b0':-.285,'b1':9,'by':9,'bz':9}
    S=[dict(t=0,Vt=V,**D),dict(t=1.,kr=5,Vt=7),dict(t=4.5,Vt=19.9),dict(t=5.2)]; fd=.2
if job=='slide':                                                                    # no cord, no push: the floor of the parent swells from behind into a slope, the newborn takes in air, wedged between slope and lid, comes out bow first and slides
    xr=M['V']; pin=np.zeros(n,int); pin[0]=1; TH=np.radians(float(sys.argv[4])); MU=float(sys.argv[5]); x[:,0]+=float(sys.argv[6]) if len(sys.argv)>6 else -.50; x[:,2]+=.112-x[:,2].min(); V=volume(x,T)
    D={**B,'kr':.05,'inner':.45,'hin':-1,'mu':MU,'b0':-.285,'b1':9,'by':9,'bz':9,'bed':0,'lift':0,'pull':0}
    S=[dict(t=0,Vt=V,**D),dict(t=1.,kr=5,Vt=6),dict(t=4,Vt=11,bed=TH*.75),dict(t=8,Vt=17,bed=TH),dict(t=10,Vt=19.9),dict(t=12)]; fd=.2
if job=='slide2':                                                                   # goes on from the state at 4 s: bed 13.5 degrees, 11 L
    xr=M['V']; pin=np.zeros(n,int); pin[0]=1; TH=np.radians(float(sys.argv[4])); MU=float(sys.argv[5]); V=volume(x,T); D={**B,'kr':5,'inner':.45,'hin':-1,'mu':MU,'b0':-.285,'b1':9,'by':9,'bz':9,'bed':np.radians(13.5),'lift':0,'pull':0}
    S=[dict(t=0,Vt=V,**D),dict(t=6,Vt=17,bed=TH),dict(t=9,Vt=19.9),dict(t=11)]; fd=.2
if job=='slide3':                                                                   # the last part: the swelling skin follows the stern (soft wall) and squeezes it out; then the parent backs off
    xr=M['V']; pin=np.zeros(n,int); pin[0]=1; TH=np.radians(float(sys.argv[4])); MU=float(sys.argv[5]); V=volume(x,T); xm=float(x[:,0].min()); XB=float(sys.argv[6]); tk=float(sys.argv[7]); BK=.199; D={**B,'kr':5,'inner':.45,'hin':-1,'mu':MU,'b0':xm-.01,'b1':9,'by':9,'bz':9,'bed':np.radians(23),'lift':0,'pull':0}
    S=[dict(t=0,Vt=V,**D),dict(t=tk*.5,Vt=18,bed=TH,b0=xm+(XB-xm)*.5),dict(t=tk,Vt=19.9,b0=XB),dict(t=tk+1)]; fd=.2
if job=='bowl':                                                                   # the simple way: the newborn floats in the gel, takes in air little by little, and is pushed softly from behind; the bowl itself is the slide. way.py bowl p3.npz TAG MU XEND SECONDS (env PAD: half width of the pad)
    xr=M['V']; pin=np.zeros(n,int); pin[0]=1; MU=float(sys.argv[4]); XB=float(sys.argv[5]); tk=float(sys.argv[6]); x[:,0]-=.52; x[:,2]+=.012; V=volume(x,T); BK=.199; D={**B,'kr':.05,'inner':.45,'hin':.103,'mu':MU,'b0':-.285,'b1':9,'by':9,'bz':9,'pull':0}
    S=[dict(t=0,Vt=V,**D),dict(t=1.,kr=5,Vt=6.5),dict(t=2.5,Vt=9),dict(t=2.5+tk,Vt=19.9,b0=XB),dict(t=3+tk),dict(t=3.01+tk,vback=BK/3),dict(t=6+tk,back=BK,b0=XB-BK,vback=BK/3),dict(t=6.01+tk,vback=0),dict(t=7+tk)]; fd=.2; back=lambda t: np.interp(t,[3+tk,6+tk],[0,BK])
if job=='bud':                                                                   # the simple way with the narrow bud: it floats in the gel, takes in air little by little, a soft push from behind, the bowl is the slide. way.py bud u2.npz TAG MU XEND SECONDS (env PAD, RAFT)
    pin=np.zeros(n,int); pin[0]=1; MU=float(sys.argv[4]); XB=float(sys.argv[5]); tk=float(sys.argv[6]); x[:,0]+=-.283-x[:,0].min(); x[:,2]+=.080-x[:,2].min(); V=volume(x,T); BK=.199; D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':-.285,'b1':9,'by':9,'bz':9,'pull':0,'fg':.28,'fl':.62,'fe':.99}
    S=[dict(t=0,Vt=V,**D),dict(t=1.2),dict(t=1.2+tk,Vt=11.3,b0=XB,fg=.34,fl=.72),dict(t=1.7+tk),dict(t=1.71+tk,vback=BK/3),dict(t=4.7+tk,back=BK,b0=XB-BK,vback=BK/3),dict(t=4.71+tk,vback=0),dict(t=6+tk)]; fd=.2; back=lambda t: np.interp(t,[1.7+tk,4.7+tk],[0,BK])
if job=='air1':                                                                  # only air. The bud floats in the gel, its stern against the back; it takes in air little by little and grows forward: the bow shows first. Outside the bonds let go, the bow opens and draws the rest after it. way.py air1 u3.npz TAG MU SECONDS Pa FE
    pin=np.zeros(n,int); pin[:5*192]=1; pin[n-2]=1; MU=float(sys.argv[4]); tk=float(sys.argv[5]); PA=float(sys.argv[6]); FE=float(sys.argv[7]); R=x[:-2].reshape(141,192,3).mean(1); y=R[:,:2]-R[:,:2].mean(0); yw=.5*np.arctan2(2*(y[:,0]*y[:,1]).sum(),(y[:,0]**2).sum()-(y[:,1]**2).sum()); c,s=np.cos(yw),np.sin(yw); X=x[:,:2]-R[:,:2].mean(0); x[:,0]=c*X[:,0]+s*X[:,1]; x[:,1]=-s*X[:,0]+c*X[:,1]
    x[:,0]+=.335-x[:,0].max(); lo=x[x[:,0]>.262,2].min(); x[:,2]+=.114-lo; V=volume(x,T); D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':-.285,'b1':9,'by':9,'bz':9,'pull':0,'fl':.62}
    xs=float(x[:,0].min()); XB=float(sys.argv[8]); x0=float(x[pin==1,0].mean()); D.update(tx=x0,ty=0,tz=-9,pull=1.); D['b0']=xs; dx=x0-xs; S=[dict(t=0,Vt=-PA*.3,fg=.28,fe=.28,**D),dict(t=.8,Vt=-PA),dict(t=tk*.5,fg=.30,fe=.28+(FE-.28)*.5,tx=x0+(XB-x0)*.5,b0=x0+(XB-x0)*.5-dx),dict(t=tk,fg=.32,fe=FE,tx=XB,b0=XB-dx),dict(t=tk+.5),dict(t=tk+.51,pull=0),dict(t=tk+2.5)]; fd=.2
if job=='part':                                                                  # the parent body backs away from the newborn that is mostly out. way.py part x5a.npz TAG MU SECONDS Pa FE
    pin=np.zeros(n,int); pin[0]=1; MU=float(sys.argv[4]); tk=float(sys.argv[5]); PA=float(sys.argv[6]); FE=float(sys.argv[7]); V=volume(x,T); BK=.32; D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':-9,'b1':9,'by':9,'bz':9,'pull':0,'fl':.62,'fg':.32}
    S=[dict(t=0,Vt=-PA,fe=.6,**D),dict(t=.01,vback=BK/tk),dict(t=tk,back=BK,fe=FE,vback=BK/tk),dict(t=tk+.01,vback=0),dict(t=tk+1)]; fd=.2; back=lambda t: np.interp(t,[0,tk],[0,BK])
if job=='lift':                                                                  # the cup lifts the light stern over the height of the lip and goes on pushing; then it lets go and the parent body backs away. way.py lift x5a.npz TAG MU Z X Pa FE
    pin=np.zeros(n,int); pin[:5*192]=1; pin[n-2]=1; MU=float(sys.argv[4]); ZL=float(sys.argv[5]); XL=float(sys.argv[6]); PA=float(sys.argv[7]); FE=float(sys.argv[8]); V=volume(x,T); BK=.199; c0=x[pin==1].mean(0); D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':-9,'b1':9,'by':9,'bz':9,'pull':4.9,'fl':.62,'fg':.32}
    S=[dict(t=0,Vt=-PA,fe=.6,tx=c0[0],ty=0,tz=c0[2],**D),dict(t=1.5,tz=ZL),dict(t=3,tx=XL,fe=FE),dict(t=3.3),dict(t=3.31,pull=0,vback=BK/2.5),dict(t=5.8,back=BK,vback=BK/2.5),dict(t=5.81,vback=0),dict(t=6.6)]; fd=.2; back=lambda t: np.interp(t,[3.31,5.8],[0,BK])
if job=='pop':                                                                   # air alone: right outside the lip the bonds let go, the shoulder that swells there leans on the lip and draws the rest out; then the parent body backs away. way.py pop x5a.npz TAG MU SECONDS Pa FE
    pin=np.zeros(n,int); pin[0]=1; MU=float(sys.argv[4]); tk=float(sys.argv[5]); PA=float(sys.argv[6]); FE=float(sys.argv[7]); V=volume(x,T); BK=.199; D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':-9,'b1':9,'by':9,'bz':9,'pull':0,'fl':.62,'fg':.32}
    S=[dict(t=0,Vt=-PA,fe=.6,**D),dict(t=tk,fe=FE),dict(t=tk+.01,vback=BK/2.5),dict(t=tk+2.5,back=BK,vback=BK/2.5),dict(t=tk+2.51,vback=0),dict(t=tk+3.3)]; fd=.2; back=lambda t: np.interp(t,[tk,tk+2.5],[0,BK])
if job=='last':                                                                  # the second stroke, with the bar of the arm: the last bump goes over the lip; then the parent body backs away. way.py last x5a.npz TAG MU SECONDS Pa FE XEND
    pin=np.zeros(n,int); pin[0]=1; MU=float(sys.argv[4]); tk=float(sys.argv[5]); PA=float(sys.argv[6]); FE=float(sys.argv[7]); XB=float(sys.argv[8]); V=volume(x,T); BK=.199; xs=float(x[:,0].min()); D={**B,'inner':.3,'hin':.103,'mu':MU,'b0':xs,'b1':9,'by':9,'bz':9,'pull':0,'fl':.62,'fg':.32}
    S=[dict(t=0,Vt=-PA,fe=.6,**D),dict(t=tk,fe=FE,b0=XB),dict(t=tk+.3),dict(t=tk+.31,vback=BK/2.5),dict(t=tk+2.8,back=BK,b0=XB-BK,vback=BK/2.5),dict(t=tk+2.81,vback=0),dict(t=tk+3.5)]; fd=.2; back=lambda t: np.interp(t,[tk+.3,tk+2.8],[0,BK])
if job=='tow':                                                                      # the cord goes in at the stern, through the hollow, to the bow edge of the raft and takes it along: pulled, not pushed
    xr=M['V']; pin=np.zeros(n,int); pin[(M['rr']<1.0)&(xr[:,0]>0.115)]=1; XR=.88; xs=float(x[pin==1,0].mean()); V=volume(x,T); tk=float(sys.argv[4])
    S=[dict(t=0,Vt=V,tx=xs,ty=0,tz=.10,pull=4.9,**{**B,'inner':.45,'hin':.103,'b0':-.285,'b1':9,'by':9,'bz':9}),dict(t=.6,tz=.125),dict(t=.6+tk*.35,tx=xs+(XR-xs)*.35,tz=.125),dict(t=.6+tk*.6,tx=xs+(XR-xs)*.6,tz=.085),dict(t=.6+tk,tx=XR,tz=.08,hin=.09),dict(t=.61+tk,pull=0),dict(t=1.6+tk)]; fd=.2
write(tag+'.in',M,x,0*x,m,pin,tp,headsdf()); sched(tag+'.sc',3e-4,fd,S); print('V',V,'box',np.ptp(x,axis=0),x.min(0),x.max(0),flush=True)
np.savez(tag+'_b.npz',back=back(np.arange(400)*fd))
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,x=a[-1],tp=tp,m=m,pin=pin,back=back(np.arange(len(a))*fd),log=o)
from cross import crossings
print([(k,crossings(a[k],T,M['ed'])[0],round(volume(a[k],T),1)) for k in range(0,len(a),max(1,len(a)//6))])
