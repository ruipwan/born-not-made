import numpy as np, subprocess, sys
from mesh import *
SHELL='./shell5'
EM,TS=1.0e6,0.37e-3      # silicone (Dragon Skin 30 class), one skin
def miura(a,b,gam,th):
    g=math.radians(gam); t=math.radians(th); H=a*math.sin(t)*math.sin(g); c=math.cos(t)*math.tan(g); S=b*c/math.sqrt(1+c*c); L=a*math.sqrt(1-(math.sin(t)*math.sin(g))**2); Vv=b/math.sqrt(1+c*c)
    p=lambda i,j: np.array([S*i,L*j+Vv*(i%2),H*(j%2)])
    def ang(e0,e1,c0,c1): V=np.array([e0,e1,c0,c1]); return dihedral(V,np.array([[0,1,2,3]]))[0]
    al=ang(p(0,1),p(1,1),p(1,0),p(0,2)); ac=ang(p(1,0),p(1,1),p(0,0),p(2,1)); return abs(al),abs(ac),S/(b*math.sin(g)),L/a,H
def write(fn,M,x,v,mass,pin,tp,head=None):
    n,nt,ne,nh=len(M['V']),len(M['T']),len(M['ed']),len(M['H']); xr=M['V']
    if head is None: D=np.ones((2,2,2),np.float32); hb=[50,0,50,1.]
    else: D,hb=head
    # edge stiffness: E t of both skins, share of width per edge
    A={}; L=np.linalg.norm(xr[M['ed'][:,0]]-xr[M['ed'][:,1]],axis=1); ta=0.5*np.linalg.norm(np.cross(xr[M['T'][:,1]]-xr[M['T'][:,0]],xr[M['T'][:,2]]-xr[M['T'][:,0]]),axis=1)
    H=M['H']; at=np.zeros(ne); key={tuple(e):k for k,e in enumerate(M['ed'])}
    for k,t in enumerate(M['T']):
        for a,b in ((0,1),(1,2),(2,0)): at[key[(min(t[a],t[b]),max(t[a],t[b]))]]+=ta[k]
    ke=(EM*2*TS)*at/np.maximum(L,1e-4)**2*0.7
    with open(fn,'wb') as f:
        np.array([n,nt,ne,nh,*D.shape,0],np.int32).tofile(f)
        for a,t in ((x,np.float32),(xr,np.float32),(v,np.float32),(mass,np.float32),(pin,np.int32),(M['T'],np.int32),(M['ed'],np.int32),(ke,np.float32),(H,np.int32),(M['cr'],np.int32),(tp,np.float32),(np.array(hb),np.float32),(D,np.float32)): np.asarray(a,dtype=t).tofile(f)
NAMES='t p h kc fold g wz damp tx ty tz pull back mu self kst inner wdens vback floorz kf headon hin Vt Bg b0 b1 by bz kr bed lift fg fl fo fe'.split()
DEF=dict(p=0,h=0.002,kc=0.0022,fold=1,g=0,wz=0,damp=1,tx=0,ty=0,tz=0,pull=0,back=0,mu=.3,self=0.004,kst=1,inner=0,wdens=0,vback=0,floorz=-9,kf=2e-4,headon=0,hin=0,Vt=0,Bg=5000,b0=-9,b1=9,by=0,bz=9,kr=0,bed=0,lift=-9,fg=0,fl=1,fo=0,fe=1)
def sched(fn,dt,fdt,rows):
    with open(fn,'w') as f:
        f.write(f'{dt} {fdt}\n'); c=dict(DEF)
        for r in rows: c.update(r); f.write(' '.join(f'{c[k]:.6g}' for k in NAMES)+'\n')
def go(inp,sc,out,n):
    r=subprocess.run([SHELL,inp,sc,out],capture_output=True,text=True); a=np.fromfile(out,np.float32).reshape(-1,n,3); return r.stdout,a[:-1],a[-1]
def masses(M,skin=0.693,pod=0.465):
    xr=M['V'];T=M['T']; ta=0.5*np.linalg.norm(np.cross(xr[T[:,1]]-xr[T[:,0]],xr[T[:,2]]-xr[T[:,0]]),axis=1); m=np.zeros(len(xr)); 
    for k in range(3): np.add.at(m,T[:,k],ta/3)
    m*=skin/m.sum(); r=np.hypot(xr[:,0]/0.17,xr[:,1]/0.10); b=(r<1)&(xr[:,2]<0.06); pm=np.where(b,m,0); m=m+pm/pm.sum()*pod; return np.maximum(m,1.2e-5)

def headsdf():
    Z=np.load('/home/claude/wd/bnm/whole/soft/prep3.npz'); return Z['D'].astype(np.float32),[float(Z['xs'][0]),0.0,float(Z['zs'][0]),float(Z['xs'][1]-Z['xs'][0])]
def volume(x,T): x=np.asarray(x,float); return np.einsum('ij,ij->i',x[T[:,0]],np.cross(x[T[:,1]],x[T[:,2]])).sum()/6*1e3

RA,RB=[float(v) for v in __import__('os').environ.get('RAFT','.170,.100').split(',')]
def raft_r(P): return np.where(P[:,2]<0.10,np.hypot(P[:,0]/RA,P[:,1]/RB),9.)
def raft(M):
    """the patch of the floor under the pod: its hinges become plate hinges (cr 9)"""
    r=raft_r(M['V']); H=M['H']; M['cr']=np.where((r[H[:,0]]<1.02)&(r[H[:,1]]<1.02),9,M['cr']); M['rr']=r; return M
