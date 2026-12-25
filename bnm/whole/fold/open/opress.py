"""as printed: the folded newborn without air, flat under the surface of the gel, in the reach of the arm. The hollow closes, the folds stay. opress.py bud.npz TAG"""
import sys,os
src,tag=sys.argv[1:3]; import numpy as np
os.environ.update(PAD='9',PADZ='-9')
from omesh import *
d=np.load(src); M=raft(build()); n=len(M['V']); xp=d['x'].astype(float); m=masses(M); tp=dihedral(xp,M['H']); x=xp-[(xp[:,0].max()+xp[:,0].min())/2-.02,xp[:,1].mean(),xp[:,2].min()-.014]
X0,X1,TOP=[float(v) for v in os.environ.get('BOX','-.200,.240,.0955').split(',')]
B=dict(p=0,h=.0022,kc=.03,kf=1.4e-3,inner=.3,mu=.05,self=.0056,headon=1,floorz=-.015,wdens=0,g=2.5,damp=5,kr=5,fg=0,lb=0,by=9,bz=9)
S=[dict(t=0,b0=x[:,0].min(),b1=x[:,0].max(),top=x[:,2].max(),**B),dict(t=2.4,b0=X0,b1=X1,top=TOP),dict(t=3.2)]
write(tag+'.in',M,x,0*x,m,np.zeros(n,int),tp,headsdf(),xp); sched(tag+'.sc',3e-4,.4,S)
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print('\n'.join(l[:200] for l in o.splitlines())); np.savez(tag+'.npz',x=a[-1],a=a); print('printed form',a[-1].min(0).round(3),a[-1].max(0).round(3),'room inside L',vol(a[-1]))
