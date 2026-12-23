import sys
from run import *
n=27074; b=np.fromfile(sys.argv[1],np.float32); a=b[:len(b)//(3*n)*3*n].reshape(-1,n,3); T=build(GAM=68)['T']
for k in list(range(0,len(a),int(sys.argv[2])))+[len(a)-1]:
    X=a[k][:-2].reshape(141,192,3); R=X.mean(1); print(k,'stern',R[0].round(2),'mid',R[70].round(2),'bow',R[-1].round(2),'box',np.ptp(a[k],axis=0).round(2),'out',round(float((a[k][:,0]>.281).mean()),2),'V',round(volume(a[k],T),1))
