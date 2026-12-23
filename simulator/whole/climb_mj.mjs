// Born, Not Made, Whole process: the new arm moves into the seat of the new tail by itself. Run: node climb_mj.mjs (writes stats.climb into bake.json)
// Frame: the head of the first pair turned half a turn; z = 0 is the raised floor, level with the platform. The base starts at -10 mm and ends at -362.5 mm.
// The new arm on a level bed pushes itself backward with the own cup: two strokes, then over the edge of the platform, down a short ramp, on to the seat (12 mm lower, two magnets in it, 30 N together)
// The turntable as it is: 36 mm behind the axis, 50 mm before it; three motors, the third on the ledge at the back. The way of the base (distance to the seat, height, pitch) is kept for the page
import {createRequire} from "module"; import fs from "fs"; import path from "path"; import {fileURLToPath} from "url"; const require=createRequire(import.meta.url), D=path.dirname(fileURLToPath(import.meta.url))+"/";const W=require(D+"whole_core.js"),G=JSON.parse(fs.readFileSync(D+"whole_geom.json"));W.init(G,JSON.parse(fs.readFileSync(D+"bake.json")),JSON.parse(fs.readFileSync(D+"birth.json")),JSON.parse(fs.readFileSync(D+"birth_tail.json")));
const mj=await (await import(D+"vendor/mujoco.js")).default(),A=G.arm,m=Object.fromEntries(A.links.map(l=>[l.name,l.epoxy_g/1000])),f=(...v)=>v.map(x=>(+x).toFixed(6)).join(" "),L=A.tools.cup,K=[900,1600,900],V=[30,45,28];
const R0=0.213,R1=0.3905; function run(MU,X0,verbose){
const st='contype="1" conaffinity="1"';
const xml=`<mujoco><option timestep="0.001" gravity="0 0 -9.81" cone="elliptic" impratio="10" integrator="implicitfast" noslip_iterations="4"/><compiler angle="degree" autolimits="true"/>
<default><geom solref="0.004 1" solimp="0.95 0.99 0.0001" friction="${MU} 0.005 0.0001"/></default>
<worldbody>
<geom name="bed" type="box" size="${f((0.28+0.1775)/2,0.10,0.01)}" pos="${f((0.28-0.1775)/2,0,-0.01)}" ${st}/>
<geom name="plat" type="box" size="${f(0.0475,0.075,0.0015)}" pos="${f(-0.225,0,-0.0025)}" ${st}/>
<geom name="ramp" type="box" size="0.01073 0.055 0.001" pos="${f(-0.28153,0,-0.00789)}" euler="0 -27.76 0" ${st}/>
<geom name="seat1" type="box" size="${f((0.324-0.2915)/2,0.055,0.005)}" pos="${f(-(0.324+0.2915)/2,0,-0.017)}" ${st}/>
<body name="mag" pos="${f(-0.3775,0,-0.017)}"><geom name="seat" type="box" size="${f(0.0535,0.055,0.005)}" ${st}/></body>
<geom name="stop" type="box" size="${f(0.004,0.055,0.006)}" pos="${f(-0.3625-0.036-0.004-0.0005,0,-0.008)}" ${st}/>
<body name="base" pos="${f(X0,0,0.0005)}"><freejoint/><geom name="tt" type="box" size="0.043 0.05 0.008" pos="0.007 0 0.008" mass="${f(m.B_Rot*0.631+0.012)}" ${st}/><geom type="box" size="0.025 0.0245 0.002" pos="-0.038 0 0.068" mass="0.014" contype="0" conaffinity="0"/><geom type="box" size="0.021 0.021 0.021" pos="-0.038 0 0.0915" mass="0.28" contype="0" conaffinity="0"/>
 <geom type="box" size="0.021 0.021 0.021" pos="${f(A.SF,0.07,0.034)}" mass="0.28" contype="0" conaffinity="0"/><geom type="box" size="0.021 0.021 0.021" pos="${f(A.SF,-0.07,0.034)}" mass="0.28" contype="0" conaffinity="0"/>
 <body name="up" pos="${f(A.SF,0,A.SZ-0.093)}"><joint name="j1" axis="0 1 0" armature="0.03"/><inertial pos="${f(0,0,A.L1/2)}" mass="${f(m.In_1+m.Out_1)}" diaginertia="0.0003 0.0003 0.00005"/>
  <body name="fore" pos="${f(0,0,A.L1)}"><joint name="j2" axis="0 1 0" armature="0.02"/><inertial pos="${f(A.L2/2,0,0)}" mass="${f(m.In_2+m.Out_2+m.Join)}" diaginertia="0.00005 0.0003 0.0003"/>
   <body name="head" pos="${f(A.L2,0,0)}"><joint name="j3" axis="0 1 0" armature="0.005"/><inertial pos="${f(A.STEM_F*.6,0,0)}" mass="${f(m.EE)}" diaginertia="0.0001 0.0001 0.0001"/>
    <body name="cup" pos="${f(A.STEM_F,0,A.HEAD_BOT-L)}"><joint name="j5" type="slide" axis="0 0 1" range="-0.0005 0.004" limited="true" stiffness="400" damping="1.6" armature="0.002"/><geom name="cup" type="cylinder" size="0.0125 0.003" pos="0 0 0.003" mass="0.006" contype="1" conaffinity="1" friction="0.8 0.005 0.0001"/></body></body></body></body></body>
</worldbody>
<tendon><fixed name="for"><joint joint="j1" coef="1"/><joint joint="j2" coef="1"/></fixed><fixed name="lev"><joint joint="j1" coef="1"/><joint joint="j2" coef="1"/><joint joint="j3" coef="1"/></fixed></tendon><equality><tendon tendon1="lev" polycoef="0 1 0 0 0" solref="0.002 1"/></equality>
<actuator><position name="a1" joint="j1" kp="${K[1]}" kv="${V[1]}" forcerange="-4 4"/><position name="a2" tendon="for" kp="${K[2]}" kv="${V[2]}" forcerange="-4 4"/><adhesion name="v" body="cup" ctrlrange="0 60" gain="1"/><adhesion name="mag" body="mag" ctrlrange="0 60" gain="1"/></actuator></mujoco>`;
const M=mj.MjModel.from_xml_string(xml),d=new mj.MjData(M),id=(t,n)=>mj.mj_name2id(M,t.value??t,n),OB=mj.mjtObj,J=n=>M.jnt_qposadr[id(OB.mjOBJ_JOINT,n)],bb=id(OB.mjOBJ_BODY,"base"),cb=id(OB.mjOBJ_BODY,"cup");
// commands in the frame of the base: r (from the axis of the turntable), z of the cup over the bed
const q=(r,z)=>{const s=W.ikArm([A.base_tail[0]+r,0,A.base_tail[2]+0.093+z],0);if(!s.q)throw "reach "+r+" "+z+" "+s.why;return s.q};
const F=q(R0,0.004),key=[];let t=0,cur=null;const go=(dt,r,z,v)=>{t+=dt;key.push({t,q:q(r,z),r,z,v})};key.push({t:0,q:F,v:0});

/* starts with the cup 4 mm over the floor (the tool is drawn into the head while the arm stands folded); push; let go and slide the cup back over the floor, never lifted: stretched out, the arm would tip over the front edge of the base */
go(2,R0,0.001,0);go(1.5,R0,-0.001,1);go(1,R0,-0.001,1);go(16,R1,-0.001,1);go(1,R1,-0.001,0);go(10,R0,0.0005,0);go(1.5,R0,-0.001,1);go(1,R0,-0.001,1);const last=R1;go(16,last,-0.001,1);go(2,last,-0.001,1);go(1,last,-0.001,0);go(1.5,last-0.012,0.012,0);go(5,0.30,0.05,0);t+=3;key.push({t,q:key.at(-1).q,v:0});
for(const [n,v] of [["j1",F[1]],["j2",F[2]-F[1]],["j3",-F[2]]])d.qpos[J(n)]=v;mj.mj_forward(M,d);
let mt=[0,0],tilt=0,out=[],T=0,dyaw=0;const lerp=(a,b,u)=>a+(b-a)*u,ea=u=>u*u*(3-2*u);let nx=0,nr=0;const rec=[];
while(T<t){let i=0;while(i<key.length-2&&key[i+1].t<=T)i++;const a=key[i],b=key[i+1],u=ea(Math.min(1,(T-a.t)/(b.t-a.t)));let Q;if(a.r!==undefined&&b.r!==undefined)Q=q(lerp(a.r,b.r,u),lerp(a.z,b.z,u));else Q=a.q.map((v,k)=>lerp(v,b.q[k],u));d.ctrl[0]=Q[1];d.ctrl[1]=Q[2];d.ctrl[2]=(b.v&&a.v)||(b.v&&u>.9)?29:0;d.ctrl[3]=30;for(let k=0;k<4;k++)mj.mj_step(M,d);T+=.004;
 for(let k=0;k<2;k++)mt[k]=Math.max(mt[k],Math.abs(d.actuator_force[k]));const x=d.xpos,Qx=d.xquat,j=4*bb;tilt=Math.max(tilt,2*Math.asin(Math.min(1,Math.hypot(Qx[j+1],Qx[j+2])))*57.3);if(T>=nr){nr+=.2;rec.push([d.xpos[3*bb]+0.3625,d.xpos[3*bb+2],2*Math.asin(Math.max(-1,Math.min(1,d.xquat[4*bb+2])))])}if(T>=nx){nx+=4;out.push([T.toFixed(0),"base",(1000*x[3*bb]).toFixed(0),(1000*x[3*bb+2]).toFixed(1),"cup",(1000*x[3*cb]).toFixed(0),(1000*x[3*cb+2]).toFixed(0),"tau",d.actuator_force[0].toFixed(1),d.actuator_force[1].toFixed(1)].join(" "))}}
if(verbose)console.log(out.join("\n")); return {rec,mu:MU,start_mm:1000*X0,end_mm:+(1000*d.xpos[3*bb]).toFixed(1),z_mm:+(1000*d.xpos[3*bb+2]).toFixed(1),pitch:+tilt.toFixed(1),end_pitch:+(2*Math.asin(Math.min(1,Math.hypot(d.xquat[4*bb+1],d.xquat[4*bb+2])))*57.3).toFixed(2),tau:+Math.max(...mt).toFixed(2)}; }
const runs=[];let way=null; for(const [m,x] of [[0.15,-0.010],[0.3,-0.010],[0.5,-0.010],[0.3,-0.008],[0.3,-0.012]]){const r=run(m,x,process.argv[2]==="v");if(m===0.3&&x===-0.010)way=r.rec;delete r.rec;runs.push(r);console.log(JSON.stringify(r))}
// the way as a table over the distance to the seat, every 5 mm: height over the seat, pitch
const tab=[];for(let d=0;d<=0.355;d+=0.005){let b=way[0];for(const q of way)if(Math.abs(q[0]-d)<Math.abs(b[0]-d))b=q;tab.push([+d.toFixed(3),+(b[1]+0.012).toFixed(4),+b[2].toFixed(4)])}console.log(tab.filter((q,i)=>i<20).map(q=>q.join(" ")).join(" | "));
const OUT=process.env.OUT||D+"bake.json",B=JSON.parse(fs.readFileSync(OUT));B.stats.climb={runs,way:tab};fs.writeFileSync(OUT,JSON.stringify(B));
