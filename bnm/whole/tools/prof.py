import json,sys,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
g=json.load(open(sys.argv[1]+'/whole_geom.json')); f=g['forms']['parent']; nx,m=f['nx'],f['m']
PO=np.array(f['PO']).reshape(nx,m,3); P=np.array(f['P']).reshape(nx,m,3); a=f['a']
fig,ax=plt.subplots(2,1,figsize=(13,9))
x=PO[:,0,0]; ax[0].plot(x,PO[:,-1,2],'k'); ax[0].plot(x,PO[:,0,2],'k'); ax[0].plot(x,P[:,0,2],'b:',lw=.8); ax[0].plot(x,P[:,-1,2],'b:',lw=.8)
ax[0].plot(x,PO[:,f['jh']+1,2],'g:',lw=.8)
pr=np.array(g['tail']['prof']); xt=a-pr[:,0]
for sg in (1,-1): ax[0].plot(sg*xt,pr[:,1],'r'); ax[0].plot(sg*xt,pr[:,2],'r')
ax[0].axhline(g['water_z'],color='c',lw=.6); ax[0].axhline(g['tank_floor_z'],color='gray'); ax[0].set_aspect('equal')
ax[1].plot(x,PO[:,:,1].max(1),'k'); ax[1].plot(x,-PO[:,:,1].max(1),'k')
for sg in (1,-1): ax[1].plot(sg*xt,pr[:,3],'r'); ax[1].plot(sg*xt,-pr[:,3],'r')
hw=np.array([P[i,f['jh'],1] if f['hole'][i] else 0 for i in range(nx)]); ax[1].plot(x,hw,'g'); ax[1].plot(x,-hw,'g'); ax[1].set_aspect('equal')
plt.tight_layout(); plt.savefig(sys.argv[2],dpi=70)
