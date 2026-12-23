"""Everything the picture needs, out of the computed runs: the arm (60/s), the newborn and the chambers (30/s, smoothed between the points)."""
import sys, json, numpy as np
from scipy.ndimage import zoom
from scipy.interpolate import CubicSpline
A=np.load("film_a.npy").astype(np.float32); J=json.load(open("film_a.json")); B=np.load("film_b.npy").astype(np.float32); out="film/"
A.tofile(out+"arm_a.f32"); B[:,:42].astype(np.float32).tofile(out+"arm_b.f32"); 
z=np.load(sys.argv[1]); x=z["x"]; nF=len(x); nu,nv=37,36; NCP=8*17; L=6*15
def up(P,a,b,per):      # P (.., n, m, 3) -> finer grid by splines
    n,m=P.shape[-3:-1]; P=CubicSpline(np.arange(n),P,axis=-3)(np.linspace(0,n-1,a))
    if per: P=np.concatenate([P,P[...,:1,:]],-2); return CubicSpline(np.arange(m+1),P,axis=-2,bc_type="periodic")(np.arange(b)*m/b)
    return CubicSpline(np.arange(m),P,axis=-2)(np.linspace(0,m-1,b))
g=x[:,:nu*nv].reshape(nF,nu,nv,3); po=x[:,nu*nv:nu*nv+2]; G=np.concatenate([np.repeat(po[:,None,None,0],nv,2),g,np.repeat(po[:,None,None,1],nv,2)],1); NB=np.zeros((nF,77,72,3),np.float32)
for f in range(nF): NB[f]=up(G[f],77,72,True)
np.round(NB/2e-5).astype("<i2").tofile(out+"nb.i16"); n0=nu*nv+2; W=np.zeros((nF,6,22,45,3),np.float32); m=(len(x[0])-n0)//6
import lock
mp=None
r,s,T,lo=lock.chamber(0); idx=np.zeros((8,17),int); c=0
for i in range(8):
    for j in range(17): rim=i in(0,7) or j in(0,16); idx[i,j]=c if rim else c+1; c+=1 if rim else 2
for f in range(nF):
    for k in range(6): W[f,k]=up(x[f,n0+k*m:n0+(k+1)*m][idx],22,45,False)
np.round(W/2e-5).astype("<i2").tofile(out+"ch.i16")
nb=lock.newborn()[0][:nu*nv]; pod=(np.abs(nb[:,0]+.02)<.016)&(np.abs(nb[:,1])<.022)&(nb[:,2]<0); json.dump(dict(na=len(A),nb=len(B),nF=nF,ph=[[p,J["ph"].index(p)] for p in dict.fromkeys(J["ph"])],phs="".join(chr(65+list(dict.fromkeys(J["ph"])).index(p)) for p in J["ph"]),rings=J["rings"],V=np.round(np.vstack([z["V"][1:2],z["V"][1:]])*(1e-3 if z["V"].max()>50 else 1),4).tolist(),pod=np.round((x[:,:nu*nv][:,pod].mean(1)),4).tolist()),open(out+"film.json","w")); print(nF,z["V"][0],z["V"][-1])
