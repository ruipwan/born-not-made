"""does the full grown open body stand by itself: from a state of the growing run on, with another pressure. ostand.py grow.npz FRAME TAG P SECONDS"""
import sys,os
src,fr,tag,P,TS=sys.argv[1],int(sys.argv[2]),sys.argv[3],float(sys.argv[4]),float(sys.argv[5]); import numpy as np
d=np.load(src); fu=np.fromfile(src[:-4]+'.out.fu',np.float32).reshape(-1,2,141)[fr,0]; os.environ['DRIFT']='1'; np.savetxt(tag+'.fu0',fu); os.environ['FU0']=tag+'.fu0'
os.environ['GROW']='1'; import re; L=open(src[:-4]+'.log').read().strip().splitlines()[fr]; os.environ['VQ']=re.search(r'inside ([0-9.]+) L',L).group(1); print('from',L[-120:])
from omesh import *
import run; run.SHELL=HERE+'/open8'
M=raft(build()); n=len(M['V']); x=d['a'][fr].astype(float).copy(); m=d['m']
B=dict(p=5000,h=.0058,kc=float(os.environ.get('KC','.03')),kf=1.4e-3,inner=.3,mu=.2,self=float(os.environ.get('SELF','.0058')),headon=0,floorz=-.30,wz=.0805,hin=.0805,wdens=1000,g=9.81,damp=2.0,kr=5,fg=1,fl=.35,hm=.0145,fe=1.02,lb=1,ms=float(os.environ.get('MS','40')))
S=[dict(t=0,**B),dict(t=.5,p=P),dict(t=TS)]
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),d['tp'],headsdf(),d['xp']); sched(tag+'.sc',2.5e-4,.2,S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); open(tag+'.log','w').write(o); print('\n'.join(re.sub(r'p \d+ |push.*?N  |pairs \d+ |strain rms','',l)[:230] for l in o.splitlines()[::3])); np.savez(tag+'.npz',a=a,x=a[-1],xp=d['xp'],tp=d['tp'],m=m)
