
import sys, json, numpy as np
sys.path.insert(0,"/mnt/user-data/outputs/bnm/light/cord")
import arm, ctl, mujoco
dt=float(sys.argv[1]); out=sys.argv[2]
_x=arm.xml
def xml2(**k):
    s,kt=_x(dt=dt,**k); s=s.replace('<site name="tip" pos="0.020 0 0"/>','<site name="tip" pos="0.046 0 0"/>')   # the point of the needle
    return s,kt
arm.xml=xml2
C=ctl.Ctl; BASE=(-.290,0,.122); C.bx=C.bx0=BASE[0]; C.qn=np.radians([82.,-94.,-78.])
a=C(T=20.,base=BASE); q=C.qn.copy(); F=1/60.
def slide(x): return x+.030      # the slide carries the arm along x, so its form hardly changes
P=[]; # path: down, three closed rings of the folded newborn (160 x 92 mm) at three heights, 20 mm/s
z0=[.018,.032,.046]; A,B=.074,.040
th=np.linspace(0,2*np.pi,2000); s=np.r_[0,np.cumsum(np.hypot(np.diff(A*np.cos(th)),np.diff(B*np.sin(th))))]
for k in range(420): u=min(1,k/239); P.append((A,0,.080+(z0[0]-.080)*u,-1))
for i,z in enumerate(z0):
    n=int(s[-1]/.020*60)
    for k in range(n): t=np.interp(k/n*s[-1],s,th); P.append((A*np.cos(t),B*np.sin(t),z,i))
    if i<2:
        for k in range(60): P.append((A,0,z+(z0[i+1]-z)*k/59,-1))
q=a.ik(P[0][0]-BASE[0]-slide(P[0][0]),P[0][2],-np.pi/2,q); d=a.d
d.qpos[a.sl]=a.qsl=slide(P[0][0]); d.qpos[a.pit]=q[0]; d.qpos[a.qj[:arm.N1]]=q[1]/arm.N1; d.qpos[a.qj[arm.N1:]]=q[2]/(arm.NB-arm.N1); a.qpit=q[0]; mujoco.mj_forward(a.m,d)
R=[]
for x,y,z,l in P:
    a.qsl=slide(x); q=a.goto(x,y,z,-np.pi/2,q,ki=.10,dt=F); p=a.p()
    R.append([x,y,z,l,*p,a.now()[2],a.d.qpos[a.sl],a.d.qpos[a.yaw],a.d.qpos[a.pit],q[1],q[2],*a.T,a.tau[0],a.tau[1]])
np.save(out,np.array(R))
