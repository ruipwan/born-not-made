"""The run for the animation: soft, tight, in over the rim, print the folded newborn in nine rings, out, soft again. Everything out of MuJoCo; saved with the angle of every bead."""
import sys, json, numpy as np, mujoco, arm, ctl
_x=arm.xml
def xml2(**k): s,kt=_x(**k); return s.replace('<site name="tip" pos="0.020 0 0"/>','<site name="tip" pos="0.046 0 0"/>'),kt
arm.xml=xml2; C=ctl.Ctl; BASE=(-.290,0,.122); C.bx=C.bx0=BASE[0]; C.qn=np.radians([82.,-94.,-78.]); F=1/60.
BP=[(0,0),(.04,.0034),(.07,.011),(.1,.0215),(.13,.037),(.158,.055),(.170,.0635),(.176,.058)]; BP=[(-x,z) for x,z in BP[:0:-1]]+BP; XS=np.arange(-.170,.1701,.005)
w=''.join(f'<geom type="capsule" fromto="{x} -.08 {z} {x} .08 {z}" size=".006" contype="1" conaffinity="2" friction="0.35"/>' for x,z in zip(XS,np.interp(XS,[b[0] for b in BP],[b[1] for b in BP])-.006))
a=C(T=20.,base=BASE,world=w,col='contype="2" conaffinity="1" friction="0.35"'); d=a.d; R=[]; PH=[]; last=None; sl_of=lambda x:x+.030
def rec(ph): R.append([d.qpos[a.sl],d.qpos[a.yaw],d.qpos[a.pit],*d.qpos[a.qj],*a.T,*a.p(),a.tau[1]]); PH.append(ph)
def ctrl(x,y,z,tilt,q,sl):
    global last
    a.qsl=sl; a.bx=a.bx0+sl; r=np.hypot(x-a.bx,y); a.qyaw=np.arctan2(y,x-a.bx); want=np.array([r,z,tilt]); last=want if last is None else last
    f0=a.fk(q); J=np.array([(a.fk(q+np.eye(3)[i]*1e-3)-f0)/1e-3 for i in range(3)]).T
    dq=np.linalg.lstsq(J,(want-last)+.12*(want-a.now()),rcond=.02)[0]; q=q+np.clip(dq,-.03,.03); last=want.copy(); a.qpit=q[0]; a.lt=a.L0+a.J1*q[1]+a.J2*q[2]-a.Tp/a.kt; a.step(int(round(F/a.m.opt.timestep))); return q
A,B=.074,.040; P0=(A*.62,0,.085); q=a.ik(P0[0]-BASE[0]-sl_of(P0[0]),P0[2],-np.pi/2,C.qn)
d.qpos[a.sl]=a.qsl=sl_of(P0[0]); d.qpos[a.pit]=q[0]; d.qpos[a.qj[:arm.N1]]=q[1]/arm.N1; d.qpos[a.qj[arm.N1:]]=q[2]/(arm.NB-arm.N1); a.qpit=q[0]; mujoco.mj_forward(a.m,d)
def go(p1,n,ph,q,tilt=-np.pi/2):
    p0=np.array(go.p); p1=np.array(p1,float)
    for k in range(n): u=(k+1)/n; u=u*u*(3-2*u); p=p0+(p1-p0)*u; q=ctrl(*p,tilt,q,sl_of(p[0])); rec(ph)
    go.p=p1; return q
go.p=P0; q=go(P0,60,"set",q)
Z=[.013+.0042*i for i in range(9)]; K=[.62,.80,.92,.98,1.,.98,.92,.80,.62]; V=.030
for i,(z,k) in enumerate(zip(Z,K)):
    q=go((A*k,0,z),70 if i==0 else 24,"in" if i==0 else "step",q); th=np.linspace(0,2*np.pi,1500); s=np.r_[0,np.cumsum(np.hypot(np.diff(A*k*np.cos(th)),np.diff(B*k*np.sin(th))))]; n=int(s[-1]/V*60)
    for j in range(n): t=np.interp((j+1)/n*s[-1],s,th); p=(A*k*np.cos(t),B*k*np.sin(t),z); q=ctrl(*p,-np.pi/2,q,sl_of(p[0])); rec("print%d"%i)
    e=1e3*np.linalg.norm(np.array(R[-n:])[:,-4:-1]-0,axis=1); print("ring",i,"cords",a.T.round(0),flush=True)
q=go((A*.62,0,.100),70,"out",q); q=go((-.075,0,.075),150,"stern",q); go.p=(-.075,0,.075); q=go((-.082,0,.052),50,"plug",q); pin=a.p(); np.savez("film_plug.npz",qpos=d.qpos,qvel=d.qvel,lt=a.lt,qpit=a.qpit,qsl=a.qsl,qyaw=a.qyaw,pin=pin); print("plug at",(1e3*pin).round(1))
np.save("film_a.npy",np.array(R,np.float32)); json.dump(PH,open("film_a.json","w")); print(len(R)/60,"s")
