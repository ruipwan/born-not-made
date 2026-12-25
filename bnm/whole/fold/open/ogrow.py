"""growing up of the open newborn, from the last state of the way out, without a break: afloat on open water, the bonds let go from the bow to the stern, the wall fills to its full thickness. ogrow.py way.npz TAG SECONDS"""
import sys,os
src,tag=sys.argv[1:3]; TK=float(sys.argv[3]); import numpy as np
d=np.load(src); FRM=int(os.environ.get('FRM','-1')); fu=np.fromfile(src[:-4]+'.out.fu',np.float32).reshape(-1,2,141)[FRM,0]; os.environ['DRIFT']='1'; np.savetxt(tag+'.fu0',fu); os.environ['FU0']=tag+'.fu0'
os.environ['GROW']='1'; import re; L=open(src[:-4]+'.log').read().strip().splitlines()[FRM]; os.environ['VQ']=re.search(r'inside ([0-9.]+) L',L).group(1); print('from',L[-120:])
from omesh import *
M=raft(build()); n=len(M['V']); x=(d['a'][FRM] if FRM>=0 else d['x']).astype(float).copy(); xp=d['xp']; tp=d['tp']; m=d['m']; HF=float(os.environ.get('HF','.0058')); FE0=float(os.environ.get('FE0','.35'))
B=dict(p=5000,h=HF,kc=float(os.environ.get('KC','.03')),kf=1.4e-3,inner=.3,mu=.2,self=.0058,headon=0,floorz=-.30,wz=.0805,hin=.0805,wdens=1000,g=9.81,damp=2.0,kr=5,fg=1,fl=.35,hm=.0145)
BK=.199; TB=float(os.environ.get('TB','3'))                                   # first the parent backs away 199 mm, then the head is far enough and plays no part any more
# ms: the full wall is stiff; with more inertia (and the same weight) the step meets its stiffness, and at rest nothing changes
fe=lambda t: FE0+(1.02-FE0)*(t-1.5)/TK
S=[dict(t=0,fe=FE0,lb=.2,ms=1,back=0,vback=BK/TB,**{**B,'headon':1,'hin':.103,'mu':.05}),dict(t=1.5,back=BK*1.5/TB,ms=1),dict(t=TB,back=BK,fe=fe(TB),ms=2),dict(t=TB+.01,vback=0,headon=0,mu=.2,fe=fe(TB+.01))]+[dict(t=1.5+q*TK,fe=fe(1.5+q*TK),lb=.2+.8*max(0,(q-.14)/.86),ms=m_) for q,m_ in ((.4,8),(.7,24),(1,40))]+[dict(t=2.5+TK),dict(t=4.5+TK,damp=3)]
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp,headsdf(),xp); sched(tag+'.sc',2.5e-4,float(os.environ.get('FDT','.2')),S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); open(tag+'.log','w').write(o); print('\n'.join(l[:330] for l in o.splitlines()[::5])); np.savez(tag+'.npz',a=a,x=a[-1],xp=xp,tp=tp,m=m)
