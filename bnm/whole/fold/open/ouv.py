"""the place of every grid point of the open newborn on the exact form of the page: quilt coordinates (as bowlBase in whole_page.js) -> ouv.npz"""
import os; os.environ.setdefault('KB','5'); os.environ.setdefault('ZIG','70')
import json
from omesh import *
from scipy.spatial import cKDTree
F=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json'))['forms']['Feeler']; nx,m=F['nx'],F['m']; P=np.array(F['P']).reshape(nx,m,3); O=np.array(F['PO']).reshape(nx,m,3); S=(P+O)/2
arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[nx//2][:,1:],axis=0),axis=1))]; ux=O[:,-1,0]; hg=arc[-1]
V=build()['V']; q=V.copy(); q[:,1]=np.abs(q[:,1])
k=6; I=np.linspace(0,nx-1,(nx-1)*k+1); J=np.linspace(0,m-1,(m-1)*k+1)
def at(i,j):
    a=np.clip(i.astype(int),0,nx-2); b=np.clip(j.astype(int),0,m-2); s=(i-a)[...,None]; t=(j-b)[...,None]; return S[a,b]*(1-s)*(1-t)+S[a+1,b]*s*(1-t)+S[a,b+1]*(1-s)*t+S[a+1,b+1]*s*t
II,JJ=np.meshgrid(I,J,indexing='ij'); G=at(II.ravel(),JJ.ravel()); d,w=cKDTree(G).query(q); i=II.ravel()[w].copy(); j=JJ.ravel()[w].copy()
for _ in range(4):
    e=.08; p0=at(i,j); du=(at(np.clip(i+e,0,nx-1),j)-at(np.clip(i-e,0,nx-1),j)); dv=(at(i,np.clip(j+e,0,m-1))-at(i,np.clip(j-e,0,m-1))); wi=(np.clip(i+e,0,nx-1)-np.clip(i-e,0,nx-1)); wj=(np.clip(j+e,0,m-1)-np.clip(j-e,0,m-1)); du/=wi[:,None]; dv/=wj[:,None]; r=q-p0
    a=(du*du).sum(1)+1e-12; b=(du*dv).sum(1); c=(dv*dv).sum(1)+1e-12; g=(r*du).sum(1); h=(r*dv).sum(1); D=a*c-b*b+1e-16; i=np.clip(i+np.clip((c*g-b*h)/D,-.5,.5),0,nx-1); j=np.clip(j+np.clip((a*h-b*g)/D,-.5,.5),0,m-1)
print('distance to the exact middle surface, mm: rms',1e3*np.sqrt(((q-at(i,j))**2).sum(1).mean()),'max',1e3*np.linalg.norm(q-at(i,j),axis=1).max())
u=np.interp(i,np.arange(nx),ux); y=np.interp(j,np.arange(m),arc); side=np.where(np.arange(NU*NV)%NV<=NV//2,1,-1); print('the first half has y',V.reshape(NU,NV,3)[70,20:80,1].mean())
sg=1 if V.reshape(NU,NV,3)[70,20:80,1].mean()>0 else -1; y=y*side*sg; np.savez('ouv.npz',u=u,y=y,hg=hg,sg=sg); print('u',u.min(),u.max(),'y',y.min(),y.max(),'half girth',hg)
