import os,sys, numpy as np
from omesh import *
from view import view,sheet
def frames(fn):
    n=NU*NV; b=np.fromfile(fn,np.float32); a=b[:len(b)//(3*n)*3*n].reshape(-1,n,3); return a[:-1] if len(a)>1 and abs(a[-1]).max()>1.5 or os.path.exists(fn[:-4]+'.log') else a
if __name__=='__main__':
    T=build()['T']; a=frames(sys.argv[1]); K=[int(v) for v in sys.argv[2].split(',')]; c=tuple(float(v) for v in sys.argv[3].split(',')) if len(sys.argv)>3 else (0,0,.19); sc=float(sys.argv[4]) if len(sys.argv)>4 else 900; ims=[]
    for k in K:
        k=k if k>=0 else len(a)+k; x=a[k]; print(k,np.ptp(x,axis=0).round(3),'x',x[:,0].min().round(3),x[:,0].max().round(3),'z',x[:,2].min().round(3),'V',round(vol(x),1))
        ims+=[view(x,T,scale=sc,az=-60,el=20,W=560,H=420,c=c),view(x,T,az=-90,el=0,scale=sc,W=560,H=420,c=c),view(x,T,az=-25,el=-18,scale=sc,W=560,H=420,c=c)]
    sheet(ims,3,'/tmp/a.png')
