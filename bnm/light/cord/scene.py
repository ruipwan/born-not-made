"""Poses of the arm for the picture and the page: every pose comes out of the physics."""
from ctl import *
import json
S=0.7; a0=0.2425*S; BASE=(-a0-0.035,0,0.115)
def rec(a): d=a.d; return dict(yaw=float(d.qpos[a.yaw]),pit=float(d.qpos[a.pit]),q=[round(float(x),5) for x in d.qpos[a.qj]],T=[round(float(x),1) for x in a.T],tip=[round(float(x),4) for x in a.p()],tau=[round(float(x),3) for x in a.tau])
if __name__=="__main__":
    out={}; Ctl.bx=BASE[0]
    floor='<geom type="box" size="0.05 0.06 0.002" pos="-0.2 0 0.08" contype="1" conaffinity="1" friction="0.4"/>'
    a=Ctl(T=12.,base=BASE); q=np.array([1.2,-1.0,-1.6]);
    for k in range(700):
        u=min(1,k/400); q=a.goto(-0.02+.05*u,0.03*u,0.17-.095*u,-np.pi/2,q,ki=0.05)
    out["print"]=rec(a); print("print",out["print"]["tip"],out["print"]["T"],out["print"]["tau"],"tilt",57.3*a.now()[2],flush=True)
    a=Ctl(T=10.,base=BASE); q=np.array([.4,-.6,.1])
    for k in range(700): u=min(1,k/500); q=a.goto(0.0+0.165*u,0,0.13,-0.05,q,ki=0.05)
    a.lock(40.); print("after locking",a.p())
    out["push"]=rec(a); print("push",out["push"]["tip"],out["push"]["T"],out["push"]["tau"],"tilt",57.3*a.now()[2],flush=True)
    p0=a.p(); print("push: resistance N, tip moves mm",end=" ")
    for F in (.5,1,1.5,2,2.5,3,4): a.d.xfrc_applied[a.m.body("tool").id,0]=-F; a.step(5000); print(F,(1e3*(a.p()-p0)).round(1),"motor %.2f"%a.tau[1],end=" | ",flush=True)
    print()
    # soft: all cords let go; the tip is tied to the newborn that floats ahead of the lip, the turntable is free, the lip (z .083 at x .17) carries the arm
    a=None; lip='<geom type="cylinder" size="0.004 0.12" pos="0.178 0 0.079" euler="90 0 0" contype="1" conaffinity="2" friction="0.3"/><geom type="plane" size="1 1 .1" pos="0 0 0.028" contype="1" conaffinity="2" friction="0.3"/>'
    a=Ctl(T=10.,base=BASE,world=lip,col='contype="2" conaffinity="1" friction="0.3"'); q=np.array([.4,-.6,.1])
    for k in range(600): u=min(1,k/450); q=a.goto(0.0+0.165*u,0,0.13,-0.12,q,ki=0.05)
    l=a.lt.copy()
    for k in range(300): a.lt=l+0.06*min(1,k/120); a.step(100)
    a.step(20000); out["soft"]=rec(a); print("soft",out["soft"]["tip"],out["soft"]["T"],out["soft"]["tau"],flush=True)
    json.dump(out,open("poses.json","w"))
