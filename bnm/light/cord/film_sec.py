import sys,numpy as np,matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from lock import P,floor
f=sys.argv[1]; z=np.load(f+".npz"); x=z["x"]; T=z["T"]; ts=[float(a) for a in sys.argv[2].split(",")]; fig,ax=plt.subplots(len(ts),1,figsize=(9,2.6*len(ts)),facecolor="k")
for a,t in zip(np.atleast_1d(ax),ts):
    q=x[min(len(x)-1,int(t*30))]; a.set_facecolor("k"); s=q[T]; m=(s[:,:,1].min(1)<0)&(s[:,:,1].max(1)>=0)
    for tri,k in zip(s[m],T[m]):
        pts=[]
        for i in range(3):
            A,B=tri[i],tri[(i+1)%3]
            if (A[1]<0)!=(B[1]<0): w=A[1]/(A[1]-B[1]); pts.append(A+(B-A)*w)
        if len(pts)==2: a.plot([pts[0][0],pts[1][0]],[pts[0][2],pts[1][2]],c="w" if k[0]<1334 else "#6fb7ff",lw=1.2)
    X=np.linspace(-.17,.17,80); a.plot(X,floor(X),c=".5"); a.plot([-.17,.17],[.065]*2,c=".25",ls=":"); a.plot([.17,.45],[.0483]*2,c=".35"); a.set_aspect("equal"); a.set_xlim(-.2,.45); a.set_ylim(-.01,.17); a.set_title("%.0f s"%t,color="w",fontsize=8); a.axis("off")
plt.tight_layout(); plt.savefig(f+".png",dpi=70)
