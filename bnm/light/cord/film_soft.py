"""Second part of the arm: the cords go slack, the tip stays in the valve of the newborn; the newborn is carried to the lip by the water; the cords pull tight again and the arm gives the last push; slack again. The place of the valve and the force on it come from the birth run (skin.c)."""
import sys, json, numpy as np, mujoco, film_base as fb
from scipy.ndimage import gaussian_filter1d
z=np.load(sys.argv[1]); n0=37*36; V=z["x"][:,n0].astype(float); HF=z["F"]; t30=np.arange(len(V))/30; T60=np.arange(0,t30[-1],1/60); g=np.stack([np.interp(T60,t30,gaussian_filter1d(V[:,i],2)) for i in range(3)],1); HF=np.stack([np.interp(T60,t30,HF[:,i]) for i in range(3)],1)
a=fb.make(); d=a.d; s0=np.load("film_plug.npz"); d.qpos[:]=s0["qpos"]; d.qvel[:]=s0["qvel"]; a.lt=s0["lt"].copy(); a.qpit=float(s0["qpit"]); a.qsl=float(s0["qsl"]); a.qyaw=float(s0["qyaw"]); mujoco.mj_forward(a.m,d); pin=s0["pin"].copy(); tb=a.m.body("tool").id; R=[]
off=pin-g[0]      # the plug sits a little over the point of the skin
def rec(m): R.append([d.qpos[a.sl],d.qpos[a.yaw],d.qpos[a.pit],*d.qpos[a.qj],*a.T,*a.p(),a.tau[1],m])
def plug(G,lim=4.):      # the valve holds the tip; returns the mean pull
    m=0
    for s in range(42):
        f=400*(G-a.p())-1.2*d.cvel[tb,3:]; n=np.linalg.norm(f); f*=min(1,lim/max(n,1e-9)); d.xfrc_applied[tb,:3]=f; a.step(4); m+=np.linalg.norm(f)/42
    return m
SL=lambda x:np.clip(x+.030-.045,-.12,.115); l=a.lt.copy(); pi0=a.qpit; q0=a.qsl; PI=float(sys.argv[3]) if len(sys.argv)>3 else .6; hold=float(sys.argv[2]) if len(sys.argv)>2 else 17.; END=25.05; log=[]
for k in range(300):      # soft
    u=min(1,k/170); u=u*u*(3-2*u); a.lt=l+.075*u; a.qpit=pi0+(PI-pi0)*u; a.qsl=q0+(SL(pin[0])-q0)*u; rec(plug(pin))
i=0
while T60[i]<hold: G=g[i]+off*max(0,1-T60[i]/3); a.qsl=float(SL(G[0])); a.qyaw=np.arctan2(G[1],G[0]+.29-a.qsl)*.5; rec(plug(G)); i+=1
print("carried by the water, pull on the valve: mean %.2f most %.2f N"%(np.mean(np.array(R)[300:,-1]),np.max(np.array(R)[300:,-1])),flush=True)
# tight again: every drum winds until its cord pulls 20 N, the slide and the shoulder stay
lt0=a.lt.copy(); n=int((18.-hold)*60)
for k in range(n):
    u=(k+1)/n; TT=float(sys.argv[4]) if len(sys.argv)>4 else 20; Tw=np.array([1.05,1.05,.95,.95])*TT*u
    for s in range(6): a.lt+=np.clip((a.T-Tw)/a.kt,-4e-4,4e-4); m=plug(g[i]) if s==5 else (a.step(4),0)[1]
    rec(m); i+=1
print("tight, cords",a.T.round(0),"tip",(1e3*a.p()).round(0),flush=True)
qm=lambda:np.array([d.qpos[a.pit],d.qpos[a.qj[:16]].sum(),d.qpos[a.qj[16:]].sum()]); q=qm(); a.qpit=q[0]; lq=a.lt-a.J1*q[1]-a.J2*q[2]; last=None; tilt0=a.now()[2]; e=[]
while T60[i]<END and i<len(g)-1:
    G=g[i]; a.qsl+=np.clip(SL(G[0])-a.qsl,-.0012,.0012); bx=a.bx0+a.qsl; r=np.hypot(G[0]-bx,G[1]); a.qyaw=np.arctan2(G[1],G[0]-bx); u=min(1,(T60[i]-18)/2); want=np.array([r,G[2],tilt0+(np.interp(r,[.27,.30,.40],[-1.57,-1.45,-.55])-tilt0)*u*u*(3-2*u)]); last=want if last is None else last; d.xfrc_applied[tb,:3]=-HF[i]; d.xfrc_applied[tb,3:]=0
    m=qm(); f0=a.fk(m); J=np.array([(a.fk(m+np.eye(3)[j]*1e-3)-f0)/1e-3 for j in range(3)]).T; Q=np.array([6,6,.4]); A=J*Q[:,None]; dq=np.linalg.solve(A.T@A+3e-4*np.eye(3),A.T@(((want-last)+.10*(want-a.now()))*Q)); q=q+np.clip(dq,-.03,.03); last=want.copy(); a.qpit=q[0]; a.lt=lq+a.J1*q[1]+a.J2*q[2]; a.step(167); e.append(np.linalg.norm(a.p()-G)); rec(np.linalg.norm(HF[i])); i+=1
print("last push: tip off by mean %.1f most %.1f mm, force most %.2f N, cords most %.0f N, shoulder most %.2f Nm, slide %.3f"%(1e3*np.mean(e),1e3*np.max(e),np.linalg.norm(HF,axis=1).max(),np.array(R)[-len(e):,35:39].max(),np.abs(np.array(R)[-len(e):,42]).max(),a.qsl),flush=True)
PULL=.12      # N: the thin line runs off the reel, through the arm, after the newborn. The arm stays tight, draws back over the lip and waits
def pull(i): e=g[i]-a.p(); return PULL*e/max(np.linalg.norm(e),1e-6)
P1=a.p(); P2=np.array([.0,0,.118]); k=0; last=None; tilt0=a.now()[2]; s1=a.qsl
while i<len(g):
    u=min(1,(k+1)/150); u=u*u*(3-2*u); G=P1+(P2-P1)*u+np.array([0,0,.035])*np.sin(np.pi*min(1,u*1.0)); a.qsl=s1+(.03-s1)*u; bx=a.bx0+a.qsl; r=np.hypot(G[0]-bx,G[1]); a.qyaw=np.arctan2(G[1],G[0]-bx); want=np.array([r,G[2],tilt0+(-1.2-tilt0)*u]); last=want if last is None else last; d.xfrc_applied[tb,:3]=pull(i)
    m=qm(); f0=a.fk(m); J=np.array([(a.fk(m+np.eye(3)[j]*1e-3)-f0)/1e-3 for j in range(3)]).T; Q=np.array([6,6,.4]); A=J*Q[:,None]; dq=np.linalg.solve(A.T@A+3e-4*np.eye(3),A.T@(((want-last)+.08*(want-a.now()))*Q)); q=q+np.clip(dq,-.03,.03); last=want.copy(); a.qpit=q[0]; a.lt=lq+a.J1*q[1]+a.J2*q[2]; a.step(167); rec(PULL); i+=1; k+=1
print("drawn back, tip",(1e3*a.p()).round(),"line out of the arm %.0f mm"%(1e3*np.linalg.norm(a.p()-g[-1])))
np.save("film_b.npy",np.array(R,np.float32)); print(len(R),"frames")
