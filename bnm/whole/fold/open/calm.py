import sys,numpy as np
from lk import *
def calm(x,pv=2,pu=1,dec=2,sig=0):
    X=x.reshape(NU,NV,3)[:,::dec].copy()
    for _ in range(pv): X=.5*X+.25*(np.roll(X,1,1)+np.roll(X,-1,1))
    for _ in range(pu): Y=X.copy(); Y[1:-1]=.5*X[1:-1]+.25*(X[2:]+X[:-2]); X=Y
    if sig:
        from scipy.ndimage import gaussian_filter1d as gf
        c=X.mean(1,keepdims=True); X=c+gf(X-c,sig,axis=0,mode='nearest')
    # back to the full ring
    n=X.shape[1]; Z=np.zeros((NU,NV,3)); Z[:,::2]=X; Z[:,1::2]=.5625*(X+np.roll(X,-1,1))-.0625*(np.roll(X,1,1)+np.roll(X,-2,1)); return Z.reshape(-1,3)
if __name__=='__main__':
    from show import show
    X=[]; 
    for f in sys.argv[2:]: X.append(calm(np.load(f)['x'],*[float(v) if '.' in v else int(v) for v in sys.argv[1].split(',')]))
    show(X)
