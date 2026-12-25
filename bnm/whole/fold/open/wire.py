import numpy as np, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
def wire(G,fn,views=((-60,20),(-25,-20),(0,89),(-90,0)),lim=None,su=2,sv=4):
    fig=plt.figure(figsize=(16,9)); 
    for k,(az,el) in enumerate(views):
        ax=fig.add_subplot(2,2,k+1); a,e=np.radians([az,el]); r=np.array([-np.sin(a),np.cos(a),0]); f=np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)]); u=np.cross(f,r); x=G@r; y=G@u
        for i in range(0,G.shape[0],su): ax.plot(np.r_[x[i],x[i,:1]],np.r_[y[i],y[i,:1]],'-',c='#c33' if i%10==0 else '#999',lw=.5 if i%10 else .9)
        for j in range(0,G.shape[1],sv): ax.plot(x[:,j],y[:,j],'-',c='#36c',lw=.5)
        ax.plot(np.r_[x[-1],x[-1,:1]],np.r_[y[-1],y[-1,:1]],'k-',lw=1.5); ax.set_aspect('equal'); ax.set_title(f'az {az} el {el}',fontsize=8)
        if lim: ax.set_xlim(lim[0],lim[1]); ax.set_ylim(lim[2],lim[3])
    plt.tight_layout(); plt.savefig(fn,dpi=70); plt.close()
if __name__=='__main__': wire(np.load(sys.argv[1])['X'],'/tmp/w.png')
