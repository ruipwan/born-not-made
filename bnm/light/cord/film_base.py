"""The run for the animation: soft, tight, in over the rim, print the folded newborn in nine rings, out, soft again. Everything out of MuJoCo; saved with the angle of every bead."""
import sys, json, numpy as np, mujoco, arm, ctl
_x=arm.xml
def xml2(**k): s,kt=_x(**k); return s.replace('<site name="tip" pos="0.020 0 0"/>','<site name="tip" pos="0.046 0 0"/>'),kt
arm.xml=xml2; C=ctl.Ctl; BASE=(-.290,0,.122); C.bx=C.bx0=BASE[0]; C.qn=np.radians([82.,-94.,-78.]); F=1/60.
BP=[(0,0),(.04,.0034),(.07,.011),(.1,.0215),(.13,.037),(.158,.055),(.170,.0635),(.176,.058)]; BP=[(-x,z) for x,z in BP[:0:-1]]+BP; XS=np.arange(-.170,.1701,.005)
w=''.join(f'<geom type="capsule" fromto="{x} -.08 {z} {x} .08 {z}" size=".006" contype="1" conaffinity="2" friction="0.35"/>' for x,z in zip(XS,np.interp(XS,[b[0] for b in BP],[b[1] for b in BP])-.006))
def make(): return C(T=20.,base=BASE,world=w,col='contype="2" conaffinity="1" friction="0.35"')
