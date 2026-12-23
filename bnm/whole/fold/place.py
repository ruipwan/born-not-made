"""finds a place for the folded newborn inside the head that touches nothing: turned nose up, as low and as far back as it goes"""
from run import *
from scipy.ndimage import map_coordinates
D,hb=headsdf()
def sdf(P): return map_coordinates(D,[(P[:,0]-hb[0])/hb[3],np.abs(P[:,1])/hb[3],(P[:,2]-hb[2])/hb[3]],order=1,mode='nearest')
def place(x,back=-0.20):
    x=x-[(x[:,0].min()+x[:,0].max())/2,0,x[:,2].min()]; S=x[::9]; best=None
    for a in np.radians(np.arange(0,41,4)):
        c,s=np.cos(a),np.sin(a); R=np.stack([c*S[:,0]-s*S[:,2],S[:,1],s*S[:,0]+c*S[:,2]],1)
        for dx in np.arange(-.05,.45,.02):
            for dz in np.arange(-.05,.25,.01):
                P=R+[dx,0,dz]; 
                if P[:,2].min()<-.01 or P[:,0].min()<-.27: continue
                inside=sdf(P).min()
                if inside<.0035: continue
                sc=P[:,0].min()+0.6*P[:,2].mean()
                if best is None or sc<best[0]: best=(sc,a,dx,dz,P[:,0].min(),P[:,0].max(),P[:,2].min(),P[:,2].max(),inside)
    print('place',[round(float(v),3) for v in best]); _,a,dx,dz=best[:4]; c,s=np.cos(a),np.sin(a); return np.stack([c*x[:,0]-s*x[:,2]+dx,x[:,1],s*x[:,0]+c*x[:,2]+dz],1)
if __name__=='__main__':
    import sys,pvh; from cross import crossings
    SC=float(sys.argv[4]) if len(sys.argv)>4 else .86; HIN=float(sys.argv[5]) if len(sys.argv)>5 else .088
    M=raft(build()); n=len(M['V']); T=M['T']; x0=np.load(sys.argv[1]+'.npz')['x']; tag=sys.argv[2]; tp=dihedral(x0,M['H']); m=masses(M); y=place(x0*SC); V0=volume(x0,T)
    write(tag+'.in',M,y,0*y,m,np.zeros(n,int),tp,(D,hb))
    B=dict(p=0,h=.003,kc=.2,kf=1.4e-3,mu=.05,headon=1,floorz=-.015,inner=.2,kr=5)
    VT=float(sys.argv[3]) if len(sys.argv)>3 else 19
    sched(tag+'.sc',4e-4,0.25,[dict(t=0,g=0,damp=12,self=.0065,kst=.02,Vt=VT,Bg=1500,**B),dict(t=1.,kst=1,self=.0082),dict(t=1.4,Bg=5000),dict(t=1.5,g=0,damp=8,wz=0,hin=0,wdens=1000),dict(t=3,g=9.81,wz=.0805,hin=HIN,damp=5),dict(t=4.5,mu=.2,damp=3)])
    o,a,v=go(tag+'.in',tag+'.sc',tag+'.out',n); print(o); np.savez(tag+'.npz',a=a,x=a[-1],tp=tp,m=m)
    for k in (0,6,len(a)-1): print(k,'crossings',crossings(a[k],T,M['ed'])[0])
    ims=[]
    for k in (0,6,len(a)-1): ims+=[pvh.scene(a[k],scale=560,c=(.2,0,.17),W=640,H=300),pvh.scene(a[k],az=-50,el=28,scale=560,c=(.2,0,.17),W=640,H=300)]
    pvh.sheet(ims,2,'/tmp/a.png')
