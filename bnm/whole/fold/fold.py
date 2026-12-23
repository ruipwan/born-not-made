from run import *
import sys,time
G0,G1=[float(v) for v in (sys.argv[7].split(',') if len(sys.argv)>7 else (.15,.55))]
FMIN=float(sys.argv[6]) if len(sys.argv)>6 else 0.1
KC=float(sys.argv[5]) if len(sys.argv)>5 else 0.6
GAM=float(sys.argv[1]); TH=float(sys.argv[2]); tag=sys.argv[3]
M=raft(build(GAM=GAM)); n=len(M['V']); al,ac,Sr,Lr,H=miura(0.043,M['row']/math.sin(math.radians(GAM)),GAM,TH); print('fold angles',math.degrees(al),math.degrees(ac),'length x',Sr,'girth x',Lr,'depth',H)
c=M['cr']; tp=dihedral(M['V'],M['H']); tp[c==1]=al; tp[c==-1]=-al; tp[c==2]=ac*-1; tp[c==-2]=ac
if len(sys.argv)>4: tp[np.abs(c)==2]*=float(sys.argv[4])

s_=lambda z: np.clip(z,0,1)**2*(3-2*np.clip(z,0,1)); NV=M['NV']; g=M['gir']; RF=float(sys.argv[8]) if len(sys.argv)>8 else 1.7; fa=np.r_[np.repeat(FMIN+(1-FMIN)*s_((g-G0)/G1),NV),FMIN,FMIN]*np.r_[s_((M['rr']-1)/(RF-1))]      # toward the corners the folds get shallower: the rings are short there
e=M['H'][:,:2]; k=(np.abs(c)>0)&(c!=9); r0=dihedral(M['V'],M['H']); tp[k]=r0[k]+(tp[k]-r0[k])*np.minimum(fa[e[k,0]],fa[e[k,1]])
m=np.full(n,1.1/n); write(tag+'.in',M,M['V'],0*M['V'],m,np.zeros(n,int),tp)
sched(tag+'.sc',5e-4,0.5,[dict(t=0,fold=0,kc=KC,damp=3,self=0.0082,inner=0.12,mu=0.0,kf=0.02,kr=5),dict(t=6,fold=1),dict(t=7,kc=0.4),dict(t=8)])
t=time.time(); o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o[-900:],round(time.time()-t),'s'); np.savez(tag+'.npz',x=a[-1],a=a,tp=tp)
