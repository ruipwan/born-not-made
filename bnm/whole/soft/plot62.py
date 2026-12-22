import numpy as np,struct
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
z=np.load('/mnt/user-data/outputs/bnm/whole/soft/prep3.npz'); D=z['D'];xs,ys,zs=z['xs'],z['ys'],z['zs']; n=49*64
import re
B=np.fromfile('out68.bin',np.float32).reshape(-1,n,3); fig,ax=plt.subplots(2,3,figsize=(15,8),facecolor='k')
for a,(i,t) in zip(ax.flat,[(10,'5 s, a little air'),(34,'17 s, pushed forward'),(46,'23 s, stands up at the opening'),(56,'28 s'),(68,'34 s, 64 percent out'),(90,'45 s, 73 percent out, hangs on the lip')]):
    a.set_facecolor('k'); a.contourf(xs,zs,(D[:,0,:].T<0),levels=[.5,1.5],colors=['#777']); q=B[min(i,len(B)-1)].reshape(49,64,3); a.axhline(.0805,color='#456',lw=.8)
    for u in range(49): a.plot(q[u,:,0],q[u,:,2],color='w',lw=.35,alpha=.7)
    for v in range(0,64,4): a.plot(q[:,v,0],q[:,v,2],color='w',lw=.35,alpha=.7)
    a.set_xlim(-.3,.6);a.set_ylim(-.03,.4);a.set_aspect('equal');a.set_title(t,color='w');a.axis('off')
plt.tight_layout();plt.savefig('/home/claude/work/p15/birth20.png',dpi=80,facecolor='k')
