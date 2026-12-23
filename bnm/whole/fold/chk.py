import sys
from view import *; from mesh import *; from cross import crossings
M=build();T=M['T']; ims=[]
for t in sys.argv[1].split(','):
    d=np.load(t+'.npz')
    for k in (8,11,14): x=d['a'][k]; c,h=crossings(x,T,M['ed']); print(t,k,'crossing edges',c,'V',np.einsum('ij,ij->i',x[T[:,0]],np.cross(x[T[:,1]],x[T[:,2]])).sum()/6*1e3, 'box',np.ptp(x,axis=0).round(3),'at',np.unique(M['V'][M['ed'][h>0][:,0]][:,0].round(1),return_counts=True))
    x=d['x']; ims+=[view(x,T,scale=640,az=-60,W=700,H=300),view(x,T,az=-90,el=0,scale=640,W=700,H=300)]
sheet(ims,2,'/tmp/a.png')
