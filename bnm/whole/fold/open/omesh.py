"""mesh of the open newborn with printed folds: seams from rim to rim, zigzag in rows (Miura fold). Points 141 x 192, no lids."""
import os, sys, math, numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.dirname(HERE))
from scipy.interpolate import CubicSpline
import run
from run import miura,sched,go,masses,headsdf
from mesh import dihedral
run.SHELL=HERE+'/open8'
run.NAMES=run.NAMES+['lb','gx','gy','gzz','gk','top','hm','ms'] if 'lb' not in run.NAMES else run.NAMES; run.DEF.update(lb=1,gx=1,gy=1,gzz=1,gk=0,top=-9,hm=0,ms=1)
_w=run.write
def write(fn,M,x,v,mass,pin,tp,head=None,xp=None):
    _w(fn,M,x,v,mass,pin,tp,head)
    with open(fn,'ab') as f: np.asarray(M['V'] if xp is None else xp,np.float32).tofile(f)
NU,NV=141,192; KA=int(os.environ.get('KA','4')); KB=int(os.environ.get('KB','10')); os.environ['KA']=str(KA); os.environ['KB']=str(KB)
ZIG=float(os.environ.get('ZIG','70'))
def build(A=None,g=None):
    """A: the angle of the zigzag in degrees, the same everywhere (over 30), or its width in points"""
    A=ZIG if A is None else A; G=np.load(HERE+'/gmesh.npz')['X'] if g is None else g; X=np.zeros_like(G); s=np.arange(NV+1)
    L=np.linalg.norm(np.diff(G,axis=0),axis=2); C=np.r_[0,np.cumsum(L.mean(1))]; row=np.stack([L[max(0,u-KB):min(NU-1,u+KB)].mean(0)*KB for u in range(NU)]); gp=np.linalg.norm(np.roll(G,-1,1)-G,axis=2).mean(1)
    for u in range(NU):
        z=abs(((u/KB)%2)-1)-0.5; c=CubicSpline(s,np.vstack([G[u],G[u,:1]]),bc_type='periodic'); a=A if A<30 else row[u]/math.tan(math.radians(A))/gp[u]; X[u]=c((np.arange(NV)+z*a)%NV)
    V=X.reshape(-1,3); id_=lambda u,v:u*NV+v%NV; T=[]
    for u in range(NU-1):
        for v in range(NV):
            a,b,c,e=id_(u,v),id_(u,v+1),id_(u+1,v),id_(u+1,v+1)
            if (u//KB)%2==0: T+=[[a,c,b],[b,c,e]]
            else: T+=[[a,c,e],[a,e,b]]
    T=np.array(T); n_=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); c_=V[T].mean(1)-np.array([0,0,.19])
    if np.einsum('ij,ij->i',n_,c_).sum()<0: T=T[:,[0,2,1]]
    E={}
    for k,t in enumerate(T):
        for a,b,c in ((t[0],t[1],t[2]),(t[1],t[2],t[0]),(t[2],t[0],t[1])): E.setdefault((min(a,b),max(a,b)),[]).append((a,b,c))
    ed=np.array(sorted(E)); H=[]; cr=[]
    for (a,b) in map(tuple,ed):
        l=E[(a,b)]
        if len(l)!=2: continue
        x,y=l; H.append([x[0],x[1],x[2],y[2]]); ua,va,ub,vb=a//NV,a%NV,b//NV,b%NV; ty=0
        if va==vb and va%KA==0: ty=1 if (va//KA)%2==0 else -1
        elif ua==ub and ua%KB==0 and 0<ua<NU-1: pn=(min(va,vb) if abs(va-vb)==1 else NV-1)//KA; ty=2*(1 if (pn+ua//KB)%2==0 else -1)
        cr.append(ty)
    gir=np.linalg.norm(np.roll(G,-1,1)-G,axis=2).sum(1)
    return dict(V=V,T=T,ed=ed,H=np.array(H),cr=np.array(cr),NU=NU,NV=NV,gir=gir)
RA,RB=[float(v) for v in os.environ.get('RAFT','.045,.045').split(',')]
def raft(M):
    P=M['V']; r=np.where(P[:,2]<0.10,np.hypot(P[:,0]/RA,P[:,1]/RB),9.); H=M['H']; M['cr']=np.where((r[H[:,0]]<1.02)&(r[H[:,1]]<1.02),9,M['cr']); M['rr']=r; return M
def vol(x):
    X=np.asarray(x,float).reshape(NU,NV,3); a=X[:-1]; b=X[1:]; an=np.roll(a,-1,1); bn=np.roll(b,-1,1); d=lambda p,q,r: np.einsum('ijk,ijk->',p,np.cross(q,r)); s=d(a,b,an)+d(an,b,bn)
    for r,sg in ((X[0],-1),(X[-1],1)): c=r.mean(0); s+=sg*np.einsum('k,ik->',c,np.cross(r,np.roll(r,-1,0)))*-1
    return abs(s)/6*1e3
if __name__=='__main__':
    M=build(); print(len(M['V']),len(M['T']),len(M['ed']),len(M['H']),np.unique(M['cr'],return_counts=True),'room inside L',vol(M['V'])); L=np.linalg.norm(M['V'][M['ed'][:,0]]-M['V'][M['ed'][:,1]],axis=1); print('edges mm',L.min()*1e3,np.median(L)*1e3,L.max()*1e3)
