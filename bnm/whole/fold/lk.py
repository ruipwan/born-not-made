import sys
from run import *
from view import *
M=build(GAM=68); T=M['T']; n=27074; b=np.fromfile(sys.argv[1],np.float32); a=b[:len(b)//(3*n)*3*n].reshape(-1,n,3); K=[int(v) for v in sys.argv[2].split(',')]; ims=[]; c=tuple(float(v) for v in sys.argv[3].split(',')) if len(sys.argv)>3 else (0,0,.19); sc=float(sys.argv[4]) if len(sys.argv)>4 else 900
for k in K: k=k if k>=0 else len(a)+k; print(k,np.ptp(a[k],axis=0).round(3),'x',a[k][:,0].min().round(3),a[k][:,0].max().round(3),round(volume(a[k],T),1)); ims+=[view(a[k],T,scale=sc,az=-60,W=700,H=360,c=c),view(a[k],T,az=-90,el=0,scale=sc,W=700,H=360,c=c)]
sheet(ims,2,'/tmp/a.png')
