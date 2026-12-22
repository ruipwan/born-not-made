import json,base64,numpy as np,pickle
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
a=json.load(open('arm.json'))['parts'];P={n:(np.frombuffer(base64.b64decode(v['p']),np.float32).reshape(-1,3),np.frombuffer(base64.b64decode(v['i']),np.uint32).reshape(-1,3)) for n,v in a.items()}
pickle.dump(P,open('/home/claude/work/arm.pkl','wb'))
def sec(p,ix,k,c):
    T=p[ix]; d=T[:,:,k]-c; s=d<0; m=(s.any(1))&(~s.all(1)); T=T[m];d=d[m];s=s[m]; odd=np.where(s.sum(1)==1,s.argmax(1),(~s).argmax(1)); r=np.arange(len(T)); o=[]
    for j in (1,2):
        q=(odd+j)%3; u=d[r,odd]/(d[r,odd]-d[r,q]); o.append(T[r,odd]+(T[r,q]-T[r,odd])*u[:,None])
    return np.stack(o,1)
fig,ax=plt.subplots(3,4,figsize=(20,14)); col=dict(zip(P,['#888','#36c','#c33','#393','#c80','#808','#0aa','#a55']))
for A,(k,c) in zip(ax.flat,[(0,0.0),(0,-.01),(0,0.03),(0,0.06),(1,-0.022),(1,0.0),(1,-0.045),(1,.025),(2,0.127),(2,0.100),(2,0.112),(2,0.15)]):
    o=[i for i in(0,1,2) if i!=k]
    for n,(p,ix) in P.items():
        if n=='B_Fix': continue
        S=sec(p,ix,k,c)
        if len(S): A.add_collection(LineCollection(1000*S[:,:,o],colors=col[n],linewidths=.8))
    A.autoscale(); A.set_title(f"{'xyz'[k]}={c}");A.set_aspect('equal');A.grid(alpha=.4)
    if k==0: A.set_xlim(-70,50);A.set_ylim(90,200)
    if k==1: A.set_xlim(-95,95);A.set_ylim(90,200)
plt.tight_layout();plt.savefig('/home/claude/work/arm_sec.png',dpi=60)
