"""Moving the slender arm: drums wind the cords to the lengths of the wished form; the tip position is measured (small magnet sensor or camera) and corrected slowly."""
from arm import *
from scipy.optimize import least_squares
class Ctl(Arm):
    def __init__(s,T=12.,**k):
        super().__init__(**k); s.Tp=T; s.m2=mujoco.MjData(s.m); s.c=np.zeros(3); s.e=np.zeros(3); s.act=None
        L0=s.lens(0,0); s.J1=(s.lens(.01,0)-L0)/.01; s.J2=(s.lens(0,.01)-L0)/.01; s.L0=L0; s.act=np.zeros(3)
    def kin(s,yaw,pit,t1,t2):
        d=s.m2; d.qpos[:]=0; d.qpos[s.yaw]=yaw; d.qpos[s.pit]=pit; d.qpos[s.qj[:N1]]=t1/N1; d.qpos[s.qj[N1:]]=t2/(NB-N1); mujoco.mj_kinematics(s.m,d); mujoco.mj_tendon(s.m,d); return d
    def lens(s,t1,t2): return s.kin(0,0,t1,t2).ten_length.copy()
    def fk(s,q): d=s.kin(0,*q); p=d.site_xpos[s.tip]; X=d.site_xmat[s.tip]; return np.array([p[0]-s.bx0,p[2],np.arctan2(X[6],X[0])])
    def ik(s,r,z,tilt,q0): # tilt: angle of the tip over the horizontal (down = -pi/2)
        f=lambda q:np.r_[(s.fk(q)[:2]-[r,z])*60,(s.fk(q)[2]-tilt)*3.,(q-s.qn)*0.006]
        return least_squares(f,q0,bounds=([-.5,-3.6,-3.4],[2.0,2.2,2.6]),xtol=1e-8,max_nfev=40).x
    def now(s): p=s.d.site_xpos[s.tip]; X=s.d.site_xmat[s.tip]; return np.array([np.hypot(p[0]-s.bx0-s.d.qpos[s.sl],p[1]),p[2],np.arctan2(X[6],X[0]*np.cos(s.d.qpos[s.yaw])+X[3]*np.sin(s.d.qpos[s.yaw]))])
    bx=0.; bx0=0.; qn=np.array([.6,-.6,-1.2])
    def lock(s,T):      # both drums of a pair pull together: the form stays, the joints are pressed
        for k in range(150): s.lt-=(T-s.Tp)/s.kt/150; s.step(40)
    def goto(s,x,y,z,tilt,q0,ki=0.0,dt=0.01):
        s.bx=s.bx0+s.qsl; r=np.hypot(x-s.bx,y); s.qyaw=np.arctan2(y,x-s.bx); want=np.array([r,z,tilt]); s.e+=ki*(want-s.now()); s.e=np.clip(s.e,[-.09,-.09,-.8],[.09,.09,.8]); t=want+s.e
        q=s.ik(t[0]+0,t[1],t[2],q0); s.qpit=q[0]; s.lt=s.L0+s.J1*q[1]+s.J2*q[2]-s.Tp/s.kt; s.step(int(round(dt/s.m.opt.timestep))); return q
if __name__=="__main__":
    a=Ctl(T=10.); q=np.array([.9,-.8,-1.4]); 
    # a stitch: 80 mm line and a circle of 40 mm radius, tip straight down, 20 mm per second
    pts=[]; 
    for u in np.linspace(0,1,300): pts.append((0.20,0,0.10,-np.pi/2))
    for u in np.linspace(0,1,400): pts.append((0.20+.08*(u-.0)*.5,0,0.10-.05*min(1,u*2),-np.pi/2))
    for u in np.linspace(0,1,1260): pts.append((0.20+.04*np.cos(2*np.pi*u),.04*np.sin(2*np.pi*u),0.05,-np.pi/2))
    import time; t0=time.time(); E=[]
    for k,p in enumerate(pts):
        q=a.goto(*p,q,ki=0.06); e=a.p()-np.array(p[:3]); E.append(e)
        if k%150==0: print(k,(1e3*e).round(1),"tilt %.0f"%(57.3*a.now()[2]),"cords",a.T.round(0),"q",(57.3*q).round(0),"pitch motor %.2f Nm"%a.tau[1],round(time.time()-t0,1),flush=True)
    E=np.array(E[700:]); print("circle: mean error %.2f mm, worst %.2f mm"%(1e3*np.linalg.norm(E,axis=1).mean(),1e3*np.linalg.norm(E,axis=1).max()))
