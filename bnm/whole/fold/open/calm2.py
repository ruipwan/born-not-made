import numpy as np
from omesh import *
from scipy.ndimage import gaussian_filter1d as gf
def calm2(x,pv,sig,w=1.):
    X=x.reshape(NU,NV,3); Y=X.copy()
    for _ in range(pv): Y=.5*Y+.25*(np.roll(Y,2,1)+np.roll(Y,-2,1))
    Y=.5*Y+.25*(np.roll(Y,1,1)+np.roll(Y,-1,1)); k=12; Z=np.concatenate([2*Y[:1]-Y[k:0:-1],Y,2*Y[-1:]-Y[-2:-k-2:-1]]); Z=gf(Z,sig,axis=0)[k:-k]; return (X+(Z-X)*w).reshape(-1,3)
