import json
pre = """BNM.setAuto(false);BNM.setCam('overview');BNM.at(0.05);BNM.step(1);stepLamps=()=>{};setCut=()=>{CUT.bowl=null;CUT.tails=[];};
window.solo=(tails)=>{const vis=(o,v)=>{if(o&&o.grp)o.grp.visible=v;};for(const k in OBJ.bowls)vis(OBJ.bowls[k],k==='c1');for(const k in OBJ.tails)vis(OBJ.tails[k],tails.includes(k));for(const k in OBJ.nb)vis(OBJ.nb[k],false);for(const k in OBJ.parts){const o=OBJ.parts[k];if(o&&o.isObject3D)o.visible=false;else if(o&&o.grp)o.grp.visible=false;else if(o&&o.mesh)o.mesh.visible=false;}};
window.iso=(c,dir,dist,fov,up,tails)=>{CAMMOVE=false;R3.controls.target.set(c[0],c[1],c[2]);R3.camera.up.set(...(up||[0,0,1]));R3.camera.position.set(c[0]+dist*dir[0],c[1]+dist*dir[1],c[2]+dist*dir[2]);R3.camera.fov=fov;R3.camera.updateProjectionMatrix();CU.uLs.value.forEach((u,i)=>{u.w=i==7?1.8:0.05;LAMPS[i].intensity=CU.uLI.value*u.w});const u=CU.uLs.value[7];u.x=c[0];u.y=c[1];LAMPS[7].position.set(c[0],c[1],2.7);LAMPS[7].target.position.set(c[0],c[1],0);for(const m of GAL.walls)m.visible=false;BNM.step(1);if(!window._as)window._as=applyState;applyState=()=>{};solo(tails||[]);R3.controls.update();cineRender(performance.now()/1e3,0.05);};
window.C=W.CELLS[0].c;1"""
S=[["js",pre]]
def v(name,c,dir,dist,fov,up,tails):
    S.append(["js","applyState=window._as||applyState;iso(%s,%s,%s,%s,%s,%s);1"%(c,json.dumps(dir),dist,fov,json.dumps(up) if up else "null",json.dumps(tails))]); S.append(["shot",name,"vp"])
side=([-1,0,0.08],3.0,20,None); plan=([0,0.001,1],1.9,20,[-1,0,0])
for nm,t in (("free",[]),("one",["A"]),("two",["A","B"])):
    v(nm+"_side","[C[0],C[1],0.22]",*side,t); v(nm+"_plan","[C[0],C[1]-0.07,0.2]",*plan,t)
v("free_q","[C[0],C[1],0.24]",[-0.7,-0.6,0.4],3.0,20,None,[])
v("two_q","[C[0],C[1],0.2]",[-0.7,-0.6,0.4],3.6,20,None,["A","B"])
v("ring_open","[C[0],C[1]-0.40,0.16]",[-0.5,-0.82,0.22],1.7,22,None,[])
v("ring_tail","[C[0],C[1]-0.40,0.16]",[-0.5,-0.82,0.22],1.7,22,None,["B"])
v("ring_open_in","[C[0],C[1]-0.36,0.14]",[-0.35,0.75,0.55],1.5,24,None,[])
v("ring_tail_in","[C[0],C[1]-0.36,0.14]",[-0.35,0.75,0.55],1.5,24,None,["B"])
json.dump(S,open('/tmp/f9.json','w'))
# comparison pair: same camera for site8 and now, plus projected outline points
S2=[["js",pre],["js","iso([C[0],C[1],0.26],[-1,0,0.08],3.3,20,null,[]);(()=>{const F=G.forms.parent,nx=F.nx,m=F.m,PO=F.PO,cv=R3.renderer.domElement,out=[];const pr=(x,z)=>{const v=new THREE.Vector3(C[0],C[1]-x,z).project(R3.camera);return [Math.round((v.x+1)/2*cv.clientWidth*10)/10,Math.round((1-v.y)/2*cv.clientHeight*10)/10];};return JSON.stringify({w:cv.clientWidth,h:cv.clientHeight,k:[pr(0,0),pr(1,0),pr(0,1)]});})()"],["shot","cmp","vp"]]
json.dump(S2,open('/tmp/c9.json','w'))
