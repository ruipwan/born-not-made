"""The run of the arm for the animation. MuJoCo. In over the rim, print the folded newborn ring by ring, fetch the round pod and set it down, print on, out, plug in at the stern."""
import json, numpy as np, mujoco, film_base as fb
a=fb.make(); d=a.d; C=type(a); BASE=fb.BASE; F=1/60.; R=[]; PH=[]; last=None; POD=0; W=.012*9.81
AA,BB,HH,ZM=.074,.040,.0168,.0302; NEEDLE=.034
def contour(z,n=1600):
    """the outline of the folded newborn at height z (same form as lock.newborn), closed, starts at the stern"""
    h=abs(z)/HH; sm=(1-h**(1/.72))**(1/2.2); s=-sm*np.cos(np.linspace(0,np.pi,n//2)); k=np.maximum((1-np.abs(s)**2.2)**.72,1e-9); sn=np.minimum(h/k,1)**(1/.9); y=k*BB*np.sqrt(np.maximum(1-sn**2,0))**.9
    return np.r_[np.c_[AA*s,y],np.c_[AA*s,-y][::-1]]
def rec(ph): R.append([d.qpos[a.sl],d.qpos[a.yaw],d.qpos[a.pit],*d.qpos[a.qj],*a.T,*a.p(),a.tau[1],POD]); PH.append(ph)
tb=a.m.body("tool").id
def ctrl(x,y,z,q,sl,tilt=-np.pi/2):
    global last
    a.qsl=sl; a.bx=a.bx0+sl; r=np.hypot(x-a.bx,y); a.qyaw=np.arctan2(y,x-a.bx); want=np.array([r,z,tilt]); last=want if last is None else last; d.xfrc_applied[tb,2]=-W*(POD==1)
    m=np.array([d.qpos[a.pit],d.qpos[a.qj[:16]].sum(),d.qpos[a.qj[16:]].sum()]); f0=a.fk(m); J=np.array([(a.fk(m+np.eye(3)[i]*1e-3)-f0)/1e-3 for i in range(3)]).T; Q=np.array([6,6,.6]); A=J*Q[:,None]; dq=np.linalg.solve(A.T@A+4e-5*np.eye(3),A.T@(((want-last)+.10*(want-a.now()))*Q)); q=q+np.clip(dq,-.03,.03); last=want.copy(); a.qpit=q[0]; a.lt=a.L0+a.J1*q[1]+a.J2*q[2]-a.Tp/a.kt; a.step(int(round(F/a.m.opt.timestep))); return q
sl_of=lambda x:x+.030
def go(p1,n,ph,q,hold=False):
    p0=np.array(go.p); p1=np.array(p1,float)
    for k in range(n): u=(k+1)/n; u=u*u*(3-2*u); p=p0+(p1-p0)*u; q=ctrl(*p,q,sl_of(p[0])); rec(ph)
    k=0
    while hold and k<150 and (k<8 or np.linalg.norm(a.p()-p1)>4e-4): q=ctrl(*p1,q,sl_of(p1[0])); rec(ph); k+=1
    go.p=p1; return q
P0=(-.055,0,.070); q=a.ik(P0[0]-BASE[0]-sl_of(P0[0]),P0[2],-np.pi/2,C.qn); d.qpos[a.sl]=a.qsl=sl_of(P0[0]); d.qpos[a.pit]=q[0]; d.qpos[a.qj[:16]]=q[1]/16; d.qpos[a.qj[16:]]=q[2]/16; a.qpit=q[0]; mujoco.mj_forward(a.m,d)
go.p=P0; q=go(P0,60,"set",q); Zs=np.linspace(-.93,.93,14)*HH; V=.030; err=[]; info=[]
for i,z in enumerate(Zs):
    c=contour(z); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; n=int(s[-1]/V*60); q=go((*c[0],ZM+z),80 if i in(0,5) else 24,"in" if i in(0,5) else "step",q,True); info.append((len(R),n,float(ZM+z)))
    for j in range(n): u=(j+1)/n*s[-1]; p=(np.interp(u,s,c[:,0]),np.interp(u,s,c[:,1]),ZM+z); q=ctrl(*p,q,sl_of(p[0])); rec("print%d"%i); err.append(np.linalg.norm(a.p()-p))
    go.p=np.array(p)
    if i==4:      # fetch the pod: it waits on a small tray above the tail side of the bowl
        q=go((-.075,0,.060),60,"up",q); q=go((-.120,0,.060),80,"fetch",q); q=go((-.120,0,.046),50,"fetch",q,True); pod0=a.p(); POD=1; q=go((-.120,0,.056),50,"lift",q); q=go((-.010,0,.056),130,"carry",q); q=go((-.010,0,.0245-NEEDLE),110,"lower",q,True); pod1=a.p(); POD=2; q=go((-.010,0,.056),80,"up",q)
        print("pod taken with the tip at",(1e3*pod0).round(1),"set down at",(1e3*pod1).round(1),flush=True)
print("path error mm: mean %.2f, 95 %% %.2f, most %.2f"%(1e3*np.mean(err),1e3*np.percentile(err,95),1e3*np.max(err)))
q=go((0,0,.062),60,"out",q); q=go((-.0765,0,.062),130,"stern",q); q=go((-.0765,0,.0325),60,"plug",q,True); pin=a.p(); np.savez("film_plug.npz",qpos=d.qpos,qvel=d.qvel,lt=a.lt,qpit=a.qpit,qsl=a.qsl,qyaw=a.qyaw,pin=pin); print("plug at",(1e3*pin).round(1))
R=np.array(R,np.float32); np.save("film_a.npy",R); json.dump(dict(ph=PH,rings=info),open("film_a.json","w")); print(len(R)/60,"s, slide %.3f..%.3f, yaw %.1f..%.1f deg, shoulder most %.2f Nm"%(R[:,0].min(),R[:,0].max(),*np.degrees([R[:,1].min(),R[:,1].max()]),np.abs(R[:,-2]).max()))
