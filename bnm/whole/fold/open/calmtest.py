import sys; sys.argv=['x']
from lk import *
from scipy.ndimage import gaussian_filter1d as gf
def calm2(x,pv,sig,w=1.):
    X=x.reshape(NU,NV,3); Y=X.copy()
    for _ in range(pv): Y=.5*Y+.25*(np.roll(Y,2,1)+np.roll(Y,-2,1))
    Y=.5*Y+.25*(np.roll(Y,1,1)+np.roll(Y,-1,1)); k=12; Z=np.concatenate([2*Y[:1]-Y[k:0:-1],Y,2*Y[-1:]-Y[-2:-k-2:-1]]); Z=gf(Z,sig,axis=0)[k:-k]; return (X+(Z-X)*w).reshape(-1,3)
T=build()['T']; b=frames('w14.out'); g=frames('g14.out'); a=frames('w12.out'); ims=[]
for x in (a[14],b[5],g[12],g[min(20,len(g)-1)]):
    c=(x[:,0].mean(),x[:,1].mean(),.16+.02)
    for pv,s in ((2,2),(2,3.2),(3,3.2)): ims.append(view(calm2(x,pv,s),T,scale=800,az=-32,el=6,W=620,H=330,c=c))
sheet(ims,3,'/tmp/a.png')
