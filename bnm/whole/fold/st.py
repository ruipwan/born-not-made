import sys
from run import *
a=np.fromfile(sys.argv[1],np.float32); n=27074; a=a[:len(a)//(3*n)*3*n].reshape(-1,n,3); T=build()['T']
for k in list(range(0,len(a),int(sys.argv[2])))+[len(a)-1]: x=a[k]; print(k,round(k*.2,1),'x',x[:,0].min().round(3),x[:,0].max().round(3),'z',x[:,2].min().round(3),'out',((x[:,0]>.281).mean()).round(2),'V',round(volume(x,T),1))
