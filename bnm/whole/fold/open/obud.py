"""the printed form: folds the full form to a small bud that keeps the form of the parent, its two openings with it. A design step, not a physical one: the folds go into their angles, the bonds draw the seams together, a lid over each opening is thought closed so that the room inside keeps its proportion.
obud.py TAG GAM TH girth_share length_share litres"""
import sys; tag=sys.argv[1]; GAM,TH,FG,FL,V1=[float(v) for v in sys.argv[2:7]]
import os; os.environ['HOLD']='1'; os.environ['FG0']=str(FG); os.environ['FL0']=str(FL)
from omesh import *
os.environ["ZIG"]=str(GAM); M=raft(build(GAM)); n=len(M['V']); al,ac,Sr,Lr,H=miura(1.33/NV*KA,.0066*KB/math.sin(math.radians(GAM)),GAM,TH); print('shares of the pattern: girth %.2f length %.2f, depth %.0f mm'%(Lr,Sr,1e3*H),'angles',np.degrees([al,ac]).round())
c=M['cr']; r0=dihedral(M['V'],M['H']); tp=r0.copy(); tp[c==1]=al; tp[c==-1]=-al; AC=float(os.environ.get('AC','1')); tp[c==2]=-ac*AC; tp[c==-2]=ac*AC
s_=lambda z: np.clip(z,0,1)**2*(3-2*np.clip(z,0,1)); fa=s_((M['rr']-1)/.7); e=M['H'][:,:2]; k=(np.abs(c)>0)&(c!=9); tp[k]=r0[k]+(tp[k]-r0[k])*np.minimum(fa[e[k,0]],fa[e[k,1]])
m=np.full(n,1.1/n); V0=vol(M['V']); write(tag+'.in',M,M['V'],0*M['V'],m,np.zeros(n,int),tp)
SX,SY,SZ=[float(v) for v in os.environ.get('SCALE','.50,.42,.44').split(',')]; GK=float(os.environ.get('GK','.02'))
D=dict(kc=.8,damp=5,self=float(os.environ.get('SELF','.0070')),inner=.15,mu=0,kf=.02,kr=5,fo=1,gk=GK)
sched(tag+'.sc',4e-4,.5,[dict(t=0,fold=0,fg=1,fe=1,**D),dict(t=6,fold=1,fg=FG,fe=FG,gx=SX,gy=SY,gzz=SZ),dict(t=7.5,kc=.4),dict(t=8)])
o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print('\n'.join(o.splitlines()[::4])[-900:]); x=a[-1]; np.savez(tag+'.npz',x=x,a=a,tp=tp,FG=FG,FL=FL); print('box',np.ptp(x,axis=0).round(3),'V',vol(x))
