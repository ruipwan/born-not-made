"""Soft newborn, input of soft.c: a structured shell (stations x ring) in the folded state of the pack, its rest form (the Feeler at the printed scale), and the signed distance of the head (wall with the open port)."""
import json, numpy as np, math
from scipy.ndimage import distance_transform_edt as edt
G=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); F=G['forms']['Feeler']; nx,m=F['nx'],F['m']; PO=np.array(F['PO']).reshape(nx,m,3); RS=G['fold2']['printed_at']; LKK=0.105/0.283**2
NU,NV=49,64; H=NV//2

import base64
TL=G['tail']; V=np.frombuffer(base64.b64decode(TL['v']),np.int16).reshape(-1,3)*TL['scale']; mt=TL['mt']; R=V.reshape(-1,2*mt,3)[::-1][:, :mt]      # rings from the closed round end (leads) to the mouth; half rings from the keel to the top
nr=len(R); mid=R[:,0]; tp=R.mean(1); sl=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(tp,axis=0),axis=1))]); L=sl[-1]
fi=np.interp(np.linspace(0,L,NU),sl,np.arange(nr)); fi[0]=0.6; fi[-1]=nr-1.4
def half(f):
    i=min(nr-2,int(f)); q=R[i]*(1-f+i)+R[i+1]*(f-i); a=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]); t=np.linspace(0,a[-1],H+1); return np.stack([np.interp(t,a,q[:,k]) for k in range(3)],1),a[-1]
rest=np.zeros((NU,NV,3)); gir=np.zeros(NU)
for u in range(NU):
    h,g=half(fi[u]); gir[u]=2*g*RS
    for v in range(NV):
        p=h[v if v<=H else NV-v].copy(); p[1]*=-1 if v>H else 1; rest[u,v]=p*RS
face=np.ones((NU-1,NV),int)
# round 20: three lengths; the bow is the top layer and looks at the open port, the stern is the bottom layer and looks at the arm: the body leaves the pack like a tissue leaves the box
import sys
SILL=float(sys.argv[2]) if len(sys.argv)>2 else 0; OUT=sys.argv[3] if len(sys.argv)>3 else 'in3t.bin'; ns=3; RSs=float(sys.argv[1]) if len(sys.argv)>1 else RS; rest*=RSs/RS; gir*=RSs/RS; F2=G['fold2']; pit=F2['pitch_mm']/1000; tot=L*RSs; sg=np.array(F2['segments_mm'][::-1],float); sg*=tot/sg.sum(); xf0=F2['pack_x_mm'][1]/1000; far0=xf0; near1=far0-sg[1]; bow=near1+sg[0]; x_at=[lambda d: bow-d, lambda d: near1+d, lambda d: far0-d]; Ls=tot/ns; cum=np.concatenate([[0],np.cumsum(sg)]); print('lengths',sg.round(3),'x',near1,far0,bow)
s=np.linspace(0,tot,NU); X=np.zeros((NU,NV,3)); X2=np.zeros((NU,NV,3)); segi=np.zeros(NU,int); podz=None
for u in range(NU):
    k=min(ns-1,int(np.searchsorted(cum,s[u],side='right')-1)); segi[u]=k; d=s[u]-cum[k]; x=x_at[k](d); lev=ns-1-k; w=max(gir[u]/8,0.002)
    for v in range(NV):
        q4=((v+0.5*NV/4+NV/2)%NV)/(NV/4); q=int(q4); r=q4-q; y=-w+2*w*r if q%2==0 else w-2*w*r; ly=4*ns-1-(4*k+(q if k%2==0 else 3-q)); z=F2['bottom_mm']/1000+0.0012+ly*pit+(0.010 if ly>=2 else 0); z=max(z,LKK*x*x+0.004+0.0008*ly) if k==2 else z; X[u,v]=[x,y,z]; X2[u,v]=[x,y,0.05*ly]
PL=None; print('top of the pack',X[...,2].max(),'floor panel of the middle length',X[segi==1][:,0,2].mean())
print('max girth',gir.max())
# head: solid wall between the inner and the outer skin, minus the front port; tail C closes the back port
P=G['forms']['parent']; Pi=np.array(P['P']).reshape(nx,m,3); Pou=np.array(P['PO']).reshape(nx,m,3); pt=P['port']; h=0.0025; x0,y0,z0=-0.30,0.0,-0.03; NX,NY,NZ=int(0.82/h),int(0.225/h),int(0.44/h)
xs=x0+h*np.arange(NX); ys=y0+h*np.arange(NY); zs=z0+h*np.arange(NZ); S=np.ones((NX,NY,NZ),bool)   # True: free
from matplotlib.path import Path
YY,ZZ=np.meshgrid(ys,zs,indexing='ij'); pts=np.stack([YY.ravel(),ZZ.ravel()],1)
def sect(A,x):
    i=int(np.clip(np.searchsorted(A[:,0,0],x)-1,0,nx-2)); t=np.clip((x-A[i,0,0])/(A[i+1,0,0]-A[i,0,0]+1e-12),0,1); return A[i,:,1:]*(1-t)+A[i+1,:,1:]*t
wo=lambda x: np.interp(x,pt['wo_x'],pt['wo_w'],left=0,right=0); hi=lambda x: np.interp(x,pt['wo_x'],pt['slab_hi']); 
for i,x in enumerate(xs):
    if abs(x)>=Pou[-1,0,0]: continue
    o=sect(Pou,x); po=Path(np.vstack([[-0.001,o[0,1]],o,[-0.001,o[-1,1]]])).contains_points(pts).reshape(NY,NZ)
    inn=np.zeros_like(po)
    if abs(x)<Pi[-1,0,0]: q=sect(Pi,x); inn=Path(np.vstack([[-0.001,q[0,1]],q,[-0.001,q[-1,1]]])).contains_points(pts).reshape(NY,NZ)
    wall=po&~inn
    if x>pt['wo_x'][0]:
        w=wo(x); zc=hi(x)+0.004; wall&=~((YY<w)&(ZZ<zc+0.02))        # the open port
    if SILL and x>0.15: wall&=~((YY<0.125)&(ZZ>SILL)&(ZZ<0.13))        # a lower sill in the middle of the open port
    S[i]=~wall
D=np.where(S,edt(S)*h-h/2,-(edt(~S)*h-h/2)).astype(np.float32)
with open(OUT,'wb') as f:
    np.array([NU,NV,NX,NY,NZ],np.int32).tofile(f); X.astype(np.float64).tofile(f); X2.astype(np.float64).tofile(f); rest.astype(np.float64).tofile(f); face.astype(np.int32).tofile(f); np.array([x0,y0,z0,h],np.float64).tofile(f); D.tofile(f)
json.dump(dict(NU=NU,NV=NV,fi=[round(float(v),4) for v in fi],seg=[float(v) for v in cum],near=float(near1),far=float(far0),bow=float(bow),bed=[float((near1+far0)/2),float(X[segi==1][:,0,2].mean())],RS=RSs),open('meta3.json','w'))
np.savez('prep3.npz',X=X,rest=rest,face=face,xs=xs,ys=ys,zs=zs,D=D)

# the panels as the page draws them: [half length, half width, z, half widths, middle]
PLY=[]
for ly in range(12):
    k=2-ly//4; us=np.where(segi==k)[0]; us=np.concatenate([us,[us[-1]+1]]) if us[-1]<NU-1 else us; x=np.array([x_at[k](s[u]-cum[k]) for u in us]); w=np.array([max(gir[u]/8,0.002) for u in us]); o=np.argsort(x); g=np.linspace(x.min(),x.max(),13); wi=np.interp(g,x[o],w[o]); z=F2['bottom_mm']/1000+0.0012+ly*pit+(0.010 if ly>=2 else 0)
    PLY.append([round(float((x.max()-x.min())/2),4),round(float(wi.max()),4),round(float(z-0.0012),4),[round(float(v),4) for v in wi],round(float((x.max()+x.min())/2),4)])
json.dump(PLY,open('ply.json','w')); print('PLY',PLY[8],PLY[0]); print('girth',gir.max(),'length',tot)
