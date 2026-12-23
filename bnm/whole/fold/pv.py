import sys,numpy as np
from view import *; from mesh import *
M=build(); T=M['T']; n=len(M['V'])
fn,ks,sc=sys.argv[1],[int(k) for k in sys.argv[2].split(',')],float(sys.argv[3]); cx=float(sys.argv[4]) if len(sys.argv)>4 else 0; cz=float(sys.argv[5]) if len(sys.argv)>5 else .15
a=np.fromfile(fn,np.float32); a=a[:len(a)//(3*n)*3*n].reshape(-1,n,3); print(len(a)); ims=[]
for k in ks: ims+=[view(a[k],T,az=-60,el=20,scale=sc,c=(cx,0,cz),W=640,H=360),view(a[k],T,az=-90,el=0,scale=sc,c=(cx,0,cz),W=640,H=360)]
sheet(ims,2,'/tmp/a.png')
