import sys,numpy as np
from lk import *
def show(X,out='/tmp/a.png',sc=1000,ang=((-60,20),(-90,0),(-25,-18)),W=560,H=420):
    T=build()['T']; ims=[]
    for x in X:
        c=tuple((x.max(0)+x.min(0))/2)
        ims+=[view(x,T,scale=sc,az=a,el=e,W=W,H=H,c=c) for a,e in ang]
    sheet(ims,len(ang),out)
if __name__=='__main__':
    X=[]
    for f in sys.argv[1:]: X.append(np.load(f)['x'])
    show(X)
