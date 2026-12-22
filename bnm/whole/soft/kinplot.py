import numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
K=np.load('kin.npz'); A=K['A'];b=K['back'];D=K['D'];xs,ys,zs=K['xs'],K['ys'],K['zs']; n=len(A)
f,ax=plt.subplots(4,3,figsize=(17,15),facecolor='k')
for a,i in zip(ax.T.flat if 0 else ax.flat,[0,12,22,33,44,54,64,72,80,88,94,n-1]):
    q=A[min(i,n-1)]; a.set_facecolor('k'); a.contourf(xs-b[min(i,n-1)],zs,(D[:,0,:].T<0),levels=[.5,1.5],colors=['#777']); a.axhline(.0805,color='#357',lw=.8)
    for u in range(49): a.plot(q[u,:,0],q[u,:,2],color='w',lw=.35,alpha=.7)
    for v in range(0,64,4): a.plot(q[:,v,0],q[:,v,2],color='w',lw=.35,alpha=.7)
    a.set_xlim(-.45,.6);a.set_ylim(-.03,.4);a.set_aspect('equal');a.set_title(str(i),color='w');a.axis('off')
plt.tight_layout();plt.savefig('/home/claude/work/p15/kin.png',dpi=60,facecolor='k')
