"""The slender arm: a chain of beads with cylindrical faces, bent and locked by cords; all motors sit at the root (Born, Not Made, 23 Dec 2026).
MuJoCo. Units m, kg, s, N. x ahead, z up. The beads turn about y only, so the arm is stiff sideways like the old four axis arm; the turntable gives the fourth direction.
Friction in a joint = MU * (sum of the cord forces that press this joint together) * (radius of the bead face): this is what makes the arm stiff."""
import numpy as np, mujoco
NB=32; L=0.400; P=L/NB; N1=16; MU=0.30
H=np.linspace(0.0115,0.0050,NB)          # distance of the cords from the middle, root to tip
WY=np.linspace(0.0070,0.0040,NB)         # half width
RF=H*0.9                                  # radius of the face
RHO=1180.; FILL=0.38                      # clear resin, share of the bead that is solid (hollow for the tubes)
EA=60e9*np.pi*(0.25e-3)**2*0.7            # braided UHMWPE cord 0.5 mm: 60 GPa, 70 percent fill (estimate)
MTUBE=0.018                               # kg/m: silicone line filled, air line, three wires
NITI=75e9*np.pi/64*(0.8e-3)**4            # one superelastic wire of 0.8 mm in the middle
def bead_mass(i): return RHO*FILL*(2*H[i]+0.004)*2*WY[i]*P+MTUBE*P
def xml(tool=0.008, base=(0,0,0.07), extra="", world="", dt=1e-4, col=""):
    s=f'''<mujoco><option timestep="{dt}" integrator="implicitfast" gravity="0 0 -9.81" cone="elliptic" impratio="10" iterations="60" tolerance="1e-12"/><size memory="50M"/>
<default><geom contype="0" conaffinity="0"/></default>
<worldbody>{world}<body name="turn" pos="{base[0]} {base[1]} {base[2]}"><joint name="slide" type="slide" axis="1 0 0" damping="4"/><joint name="yaw" axis="0 0 1" armature="2e-3" damping="0.02"/><geom type="cylinder" size="0.024 0.006" mass="0.12"/>
<site name="d1t" pos="-0.012 0 0.012"/><site name="d1b" pos="-0.012 0 -0.012"/>
<body name="sh"><joint name="pitch" axis="0 -1 0" armature="1e-3" damping="0.02"/><geom type="box" size="0.012 0.010 0.014" mass="0.02"/>
<site name="r1t" pos="0.004 0 {H[0]}"/><site name="r1b" pos="0.004 0 {-H[0]}"/><site name="r2t" pos="0.004 0 0.001"/><site name="r2b" pos="0.004 0 -0.001"/>'''
    for i in range(NB):
        m=bead_mass(i); h=H[i]; w=WY[i]; x0=0.006 if i==0 else P
        s+=f'<body name="b{i}" pos="{x0} 0 0"><joint name="j{i}" axis="0 -1 0" solreffriction="0.0004 1" solimpfriction="0.9995 0.9999 0.001" stiffness="{NITI/P:.6f}" damping="2e-5" armature="1.5e-6" range="-0.42 0.42" limited="true"/>'
        s+=f'<geom name="g{i}" type="box" size="{P/2*.96} {w} {h+0.002}" pos="{P/2} 0 0" mass="{m}" {col}/>'
        for e,x in (("a",P*0.15),("c",P*0.85)):
            if i<N1: s+=f'<site name="t1{e}{i}" pos="{x} 0 {h}"/><site name="u1{e}{i}" pos="{x} 0 {-h}"/><site name="t2{e}{i}" pos="{x} 0 0.0008"/><site name="u2{e}{i}" pos="{x} 0 -0.0008"/>'
            else: s+=f'<site name="t2{e}{i}" pos="{x} 0 {h}"/><site name="u2{e}{i}" pos="{x} 0 {-h}"/>'
    s+=f'<body name="tool" pos="{P} 0 0"><geom name="toolg" type="cylinder" size="0.004 0.010" pos="0.008 0 0" euler="0 90 0" mass="{tool}"/><site name="tip" pos="0.020 0 0"/>{extra}</body>'
    s+='</body>'*NB+'</body></body></worldbody><tendon>'
    for k,(a,rt,hi) in enumerate((("t1","r1t",N1),("u1","r1b",N1),("t2","r2t",NB),("u2","r2b",NB))):
        s+=f'<spatial name="{a}"><site site="{rt}"/>'+''.join(f'<site site="{a}{e}{i}"/>' for i in range(hi) for e in "ac")+'</spatial>'
    k1=EA/(L*0.5+0.12); k2=EA/(L+0.12)
    s+='</tendon><actuator><motor name="myaw" joint="yaw"/><motor name="mpitch" joint="pitch"/>'+''.join(f'<motor name="m{a}" tendon="{a}"/>' for a in ("t1","u1","t2","u2"))+'<motor name="mslide" joint="slide"/></actuator></mujoco>'
    return s,(k1,k1,k2,k2)
class Arm:
    def __init__(s,**k):
        s.xml,s.kt=xml(**k); s.kt=np.array(s.kt); s.m=mujoco.MjModel.from_xml_string(s.xml); s.d=mujoco.MjData(s.m); m=s.m
        s.j=np.array([m.joint(f"j{i}").dofadr[0] for i in range(NB)]); s.qj=np.array([m.joint(f"j{i}").qposadr[0] for i in range(NB)]); s.yaw=m.joint("yaw").qposadr[0]; s.pit=m.joint("pitch").qposadr[0]
        s.tip=m.site("tip").id; s.T=np.zeros(4); s.qyaw=0.; s.qpit=0.; s.free=False; mujoco.mj_forward(m,s.d); s.l0=s.d.ten_length.copy(); s.lt=s.l0.copy(); s.kv=8.0; s.Tmax=80.; s.tau=[0,0]
        s.sl=m.joint('slide').qposadr[0]; s.qsl=0.
    def step(s,n=1):
        m,d=s.m,s.d
        for _ in range(n):
            T=np.clip(s.kt*(d.ten_length-s.lt)+s.kv*d.ten_velocity,0,s.Tmax); s.T=T; d.ctrl[2:6]=-T; d.ctrl[6]=np.clip(4000*(s.qsl-d.qpos[s.sl])-60*d.qvel[s.sl],-15,15); s.push=d.ctrl[6]
            N=np.where(np.arange(NB)<N1,T.sum(),T[2]+T[3]); m.dof_frictionloss[s.j]=MU*N*RF+2e-5
            if s.free: d.ctrl[0]=-0.002*d.qvel[s.yaw]; d.ctrl[1]=-0.002*d.qvel[s.pit]
            else: d.ctrl[0]=np.clip(40*(s.qyaw-d.qpos[s.yaw])-1.2*d.qvel[s.yaw],-1.5,1.5); d.ctrl[1]=np.clip(120*(s.qpit-d.qpos[s.pit])-2.0*d.qvel[s.pit],-1.5,1.5)
            s.tau=[d.ctrl[0],d.ctrl[1]]; mujoco.mj_step(m,d)
    def tens(s,T):      # wind the drums until every cord has the force T (slow winches, one after the other in small turns)
        T=np.broadcast_to(np.asarray(T,float),4)
        for _ in range(400): s.lt+=np.clip((s.T-T)/s.kt,-2e-5,2e-5)*0.5; s.step(5)
    def p(s): return s.d.site_xpos[s.tip].copy()
if __name__=="__main__":
    a=Arm(); print("mass of the moving arm %.1f g, beads %.2f to %.2f g, cord stiffness %.0f N/mm"%(1e3*(sum(bead_mass(i) for i in range(NB))+.008),1e3*bead_mass(0),1e3*bead_mass(NB-1),a.kt[0]/1e3))
    print("T per cord | sag of the tip mm | sag with 10, 20, 50, 100, 200 g more at the tip mm | tilt")
    for T in (0,2,5,10,20,30,40):
        a=Arm(); g=a.m.opt.gravity.copy(); a.m.opt.gravity[:]=0; a.tens(T); a.lt[:]=a.lt if T else a.l0+0.2; z0=a.p()[2]; a.m.opt.gravity[:]=g; a.step(12000); r=[1e3*(z0-a.p()[2])]; b=a.m.body("tool").id
        for q in (10,20,50,100,200): a.d.xfrc_applied[b,2]=-q*9.81e-3; a.step(8000); r.append(1e3*(z0-a.p()[2]))
        print("%4.0f N"%T,"  ".join("%7.1f"%x for x in r), "shoulder %.3f Nm"%a.tau[1], "cords", a.T.round(0),flush=True)
