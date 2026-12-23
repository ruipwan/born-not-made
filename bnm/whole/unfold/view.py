"""python3 view.py file.npz out.png which frames(comma) : side view and view from above, with the wall of the head in the middle plane"""
import sys, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.collections import PolyCollection
sys.path.insert(0,'/root/claude-science-work/claude-042486f3/.cache/wu'); import pack
f=np.load(sys.argv[1]); x=f['x']; q=pack.load(sys.argv[3]); T=q['tris']; Z=q['Z']; fr=[int(a) for a in sys.argv[4].split(',')]; bk=f['back'] if 'back' in f.files else np.zeros(len(x)); lv=f['lz'] if 'lz' in f.files else np.full(len(x),.103)
n=len(fr); c=3; r=-(-n//c); fig,ax=plt.subplots(2*r,c,figsize=(16,3.5*r*1.75),squeeze=False,facecolor='k')
for a in ax.ravel(): a.set_facecolor('k'); a.set_aspect('equal'); a.set_xlim(-.3,.62); a.tick_params(colors='.5',labelsize=6)
for k,i in enumerate(fr):
    P=x[i].astype(float); t=P[T]; N=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    for j,(u,v,d,sg) in enumerate(((0,2,1,-1),(0,1,2,1))):
        a=ax[2*(k//c)+j,k%c]; o=np.argsort(sg*t.mean(1)[:,d]); L=np.array([.3,-.6,.75]) if j==0 else np.array([.4,.4,.8]); s=.25+.65*np.abs(N@L/np.linalg.norm(L)); col=np.stack([s,s,s,np.full_like(s,.75)],1)
        a.add_collection(PolyCollection(t[o][:,:,[u,v]],facecolors=col[o],edgecolors='none')); a.set_ylim((-.04,.32) if j==0 else (-.2,.2))
        if j==0: a.contour(Z['xs']-bk[i],Z['zs'],Z['D'][:,0].T,[0],colors='c',linewidths=.7); a.plot([-.3,.283-bk[i],.283-bk[i],.62],[lv[i],lv[i],.0805,.0805],color='tab:blue',lw=.7); a.set_title('frame %d  V %.2f L'%(i,f['V'][i]),color='w',fontsize=8)
plt.tight_layout(); plt.savefig(sys.argv[2],dpi=70); plt.close()
