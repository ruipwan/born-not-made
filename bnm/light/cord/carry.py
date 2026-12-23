"""The run of the arm in the parent (scale .6): lie in the pack as its spine, lift it over the lip, let go of the stiffness, draw back. 60 g of newborn hang on the last 13 beads."""
from ctl import *
import json
S=.6; BASE=(-0.290,0,0.122); TRAVEL=.170; SILL=(0.170,0.063); LOAD=0.060; NL=13
GEL=0.058
def weigh(a,ids,W):      # in the bath the newborn floats (its silicone weighs 5 percent more than the bath); out of the bath it has its full weight
    for b in ids: z,x=a.d.xpos[b][2],a.d.xpos[b][0]; s=np.clip((z+.006-GEL)/.012,0,1); a.d.xfrc_applied[b,2]=-W*9.81/NL*(.05+.95*s)
def sim(T=26.,TL=45.,load=LOAD,out=None):
    Ctl.bx=Ctl.bx0=BASE[0]; BP=[(0,0),(.04,.0034),(.07,.011),(.1,.0215),(.13,.037),(.158,.055),(.170,.0635),(.176,.058)]; BP=[(-x,z) for x,z in BP[:0:-1]]+BP; XS=np.arange(-.170,.1701,.005); w=''.join(f'<geom type="capsule" fromto="{x} -.08 {z} {x} .08 {z}" size=".006" contype="1" conaffinity="2" friction="0.35"/>' for x,z in zip(XS,np.interp(XS,[b[0] for b in BP],[b[1] for b in BP])-.004))      # the bowl and its lip; the skin of the newborn (4 mm) lies between
    a=Ctl(T=T,base=BASE,world=w,col='contype="2" conaffinity="1" friction="0.35"'); ids=[a.m.body(f"b{i}").id for i in range(NB-NL,NB)]; R=[]; q=np.array([.05,-.6,.6])
    def rec(ph,frac=0): d=a.d; R.append(dict(ph=ph,sl=round(float(d.qpos[a.sl]),4),yaw=round(float(d.qpos[a.yaw]),4),pit=round(float(d.qpos[a.pit]),5),q=[round(float(x),4) for x in d.qpos[a.qj]],T=[round(float(x),1) for x in a.T],tau=round(float(a.tau[1]),3),tip=[round(float(x),4) for x in a.p()]))
    key=[("lie",.100,.032,.0,1.0,0,0),("load",.100,.032,.0,.6,1,0),("rise",.125,.055,.30,2.0,1,.02),("lip",.175,.086,.22,2.5,1,.075),("carry",.266,.088,.0,4.0,1,TRAVEL),("breathe",.266,.088,.0,6.0,.6,TRAVEL),("back",.100,.080,.02,4.0,.1,.030),("push",.195,.082,.0,3.0,0,.115)]; sl=0.; p=np.array([.095,.050,.05]); a.qn=q.copy(); q=a.ik(p[0]-BASE[0],p[1]+.01,p[2],q); a.d.qpos[a.pit]=q[0]; a.d.qpos[a.qj[:N1]]=q[1]/N1; a.d.qpos[a.qj[N1:]]=q[2]/(NB-N1); a.qpit=q[0]; mujoco.mj_forward(a.m,a.d); print('start',np.round(1e3*a.p(),1),np.degrees(q).round(0)); W=0
    for ph,x,z,t,dur,ld,sb in key:
        n=int(dur*60); p0=p.copy(); W0=W; sl0=sl
        for k in range(n):
            u=(k+1)/n; u=u*u*(3-2*u); p=p0+(np.array([x,z,t])-p0)*u; W=W0+(ld*load-W0)*min(1,(k+1)/n*(1.5 if ph=="load" else 1))
            for b in ids: a.d.xfrc_applied[b,2]=-W*9.81/NL
            sl=sl0+(sb-sl0)*u; a.qsl=sl; weigh(a,ids,W)
            q=a.goto(p[0],0,p[1],p[2],q,ki=.10,dt=1/60.); rec(ph)
        print("%-6s"%ph,"tip",np.round(1e3*a.p(),1),"wanted",np.round(1e3*p[:2],1),"cords",a.T.round(0),"shoulder %.2f Nm"%a.tau[1],"slide %.1f N"%a.push,"tilt %.0f"%(57.3*a.now()[2]),flush=True)
    return a,R,rec,ids
if __name__=="__main__":
    a,R,rec,ids=sim()
    for b in ids: a.d.xfrc_applied[b]=0
    t=a.m.body("tool").id; p0=a.p()
    for F in (.5,1.,2.,3.): a.d.xfrc_applied[t,0]=-F; a.step(4000); print("push against %.1f N: tip moves"%F,(1e3*(a.p()-p0)).round(1))
    a.d.xfrc_applied[t]=0; a.step(4000); l=a.lt.copy()
    pi0=a.qpit; sl0=a.qsl
    for k in range(360):      # soft: the drums give 50 mm of cord; the newborn swims on and draws the end along with 0.15 N, the turntable is free
        a.lt=l+.05*min(1,k/60); u=min(1,k/200); u=u*u*(3-2*u); a.qpit=pi0+(.10-pi0)*u; a.qsl=sl0+(.03-sl0)*u; a.d.xfrc_applied[t,0]=.15*min(1,k/60); a.step(166); rec("soft")
        if k%60==59: print("  soft",k,np.round(1e3*a.p(),1),"speed %.3f"%np.abs(a.d.qvel).max(),"ncon",a.d.ncon,a.m.dof_frictionloss[a.j][:2],"bias",a.d.qfrc_bias[a.j][:3].round(3),"con",a.d.qfrc_constraint[a.j][:3].round(3),"iter",a.d.solver_niter[0])
    print("soft tip",np.round(1e3*a.p(),1),"cords",a.T.round(0)); json.dump(R,open("carry.json","w")); print(len(R),"frames")
