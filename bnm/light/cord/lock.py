"""The way out: six water chambers in the double wall of the head fill one after the other from the tail side to the lip. Soft bodies with bnm/engine (skin.c)."""
import sys, json, numpy as np; sys.path.insert(0,"/home/claude/work/eng"); import skin
from scipy.spatial import cKDTree
g=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json'))['forms']['parent']; S=.6; P=np.array(g['P']).reshape(141,50,3)*S
fx=P[:,0,0]; fz=P[:,0,2]; ok=np.abs(fx)<=.1705
def floor(x): return np.interp(x,fx[ok],fz[ok])
def solid():
    import os,pickle
    if os.path.exists('/tmp/solid3.pkl'): return pickle.load(open('/tmp/solid3.pkl','rb'))
    hole=np.array(g['hole'])[:140,None]&(np.arange(49)<g['jh'])&(np.arange(140)[:,None]>70); U=np.stack([P[:-1,:-1],P[1:,:-1],P[1:,1:],P[:-1,1:]],2)[~hole].reshape(-1,4,3); q=[]; gu=np.linspace(0,1,5)
    for a in gu:
        for b in gu: q.append(U[:,0]*(1-a)*(1-b)+U[:,1]*a*(1-b)+U[:,2]*a*b+U[:,3]*(1-a)*b)
    q=np.vstack(q); T=cKDTree(q)
    def sd(p):
        q=p.copy(); q[:,1]=np.abs(q[:,1]); d,_=T.query(q); d-=.0008; under=(np.abs(p[:,0])<.171)&(p[:,2]<floor(p[:,0])); side=np.zeros(len(p),bool); st=np.abs(fx[None]-0)
        for i in range(0,len(p),200000):
            pp=p[i:i+200000]; k=np.clip(np.searchsorted(fx,pp[:,0]),1,139); side[i:i+200000]=(np.abs(pp[:,0])<.171)&(np.abs(pp[:,1])>np.array([np.interp(zz,P[j,20:,2],P[j,20:,1]) for zz,j in zip(pp[:,2],k)]))&(pp[:,2]<.18)
        under|=side; d[under]=-d[under]-.0016; return d
    r=skin.Solid.of(sd,(-.20,0,-.02),(.46,.13,.24),.003,mirror=True); pickle.dump(r,open('/tmp/solid3.pkl','wb')); return r
def closed_mesh(nu,nv):
    """nu rings of nv points and two poles; seen from outside against the clock when the ring runs y to z and u along x"""
    T=[]
    for i in range(nu-1):
        for j in range(nv):
            a,b=i*nv+j,i*nv+(j+1)%nv; c,d=a+nv,b+nv; T+=[(a,b,d),(a,d,c)] if (i+j)%2 else [(a,b,c),(b,d,c)]
    n=nu*nv
    for j in range(nv): T+=[(n,(j+1)%nv,j),(n+1,(nu-1)*nv+j,(nu-1)*nv+(j+1)%nv)]
    return np.array(T,np.int32)
def newborn(nu=37,nv=36,L=.107,W=.052,H=.034):
    s=np.cos(np.linspace(np.pi,0,nu+2))[1:-1]; k=(1-np.abs(s)**2.2)**.72; th=np.arange(nv)*2*np.pi/nv; c,z=np.cos(th),np.sin(th); e=lambda v:np.sign(v)*np.abs(v)**.9
    f=lambda a,b,h:np.vstack([np.stack([np.repeat(a*s,nv),np.outer(k,b*e(c)).ravel(),np.outer(k,h*e(z)).ravel()],1),[[-a,0,0],[a,0,0]]])
    return f(L,W,H),f(.074,.040,.0168)+[0,0,.0302],closed_mesh(nu,nv)
NC=6; XC=np.linspace(-.1660,.1620,NC+1); TOP=np.array([[.120,.112,.100,.088,.078,.069],[.135,.130,.118,.100,.084,.072],[.130,.128,.122,.114,.104,.092],[.128,.128,.122,.108,.088,.0665],[.120,.122,.122,.118,.100,.0665]][int(sys.argv[6]) if len(sys.argv)>6 else 0])
def chamber(k,nx=8,ny=17,W=.068):
    """a flat pillow on the floor of the bowl: lower sheet held, upper sheet long enough for its height. Rim shared by both sheets"""
    x0,x1=XC[k]+.0015,XC[k+1]-.0015; hh=TOP[k]-floor((x0+x1)/2); rest=[]; st=[]; up=-np.ones((nx,ny),int); lo=up.copy(); low=[]
    for i in range(nx):
        for j in range(ny):
            u,v=i/(nx-1),2*j/(ny-1)-1; x,y=x0+(x1-x0)*u,W*v; z=floor(x)+.0022; rim=i in(0,nx-1) or j in(0,ny-1); lo[i,j]=len(st); low.append(len(st)); st.append((x,y,z)); rest.append((x,y,z))
            if rim: up[i,j]=lo[i,j]; continue
            q=(4*u*(1-u))**.5*(1-abs(v)**9)**.7*(.86+.42*v*v); up[i,j]=len(st); st.append((x,y,z+.0050)); rest.append((x,y,z+hh*q))
    T=[]
    for M,s in((up,1),(lo,-1)):
        for i in range(nx-1):
            for j in range(ny-1):
                a,b,c,e=M[i,j],M[i+1,j],M[i+1,j+1],M[i,j+1]; ac=(i+j)%2; ac=1 if (i,j) in((0,0),(nx-2,ny-2)) else 0 if (i,j) in((nx-2,0),(0,ny-2)) else ac; q=[(a,b,c),(a,c,e)] if ac else [(a,b,e),(b,c,e)]; T+=[t if s>0 else t[::-1] for t in q]
    T=np.array(T,np.int32); return np.array(rest),np.array(st),T,np.array(low)
def scene():
    R,X,T=newborn(); n=len(R); R,X,T=[R],[X],[T]; H=[]
    for k in range(NC): r,x,t,l=chamber(k); R.append(r); X.append(x); T.append(t+n); H.append(l+n); n+=len(r)
    return np.vstack(R),np.vstack(X),np.vstack(T),np.concatenate(H)
if __name__=="__main__":
    dt=float(sys.argv[1]) if len(sys.argv)>1 else 1e-4; out=sys.argv[2] if len(sys.argv)>2 else "lock"; end=float(sys.argv[3]) if len(sys.argv)>3 else 32; mu=float(sys.argv[4]) if len(sys.argv)>4 else .3
    R,X,T,H=scene(); b=skin.bodies(T,len(R)); V0=[skin.volume(X,T[b==k]) for k in range(NC+1)]; Vr=[skin.volume(R,T[b==k]) for k in range(NC+1)]; print("points",len(R),"start L",np.round(1e3*np.array(V0),3),"full L",np.round(1e3*np.array(Vr),3))
    F=[1.0]*NC; A=float(sys.argv[5])*1e-3 if len(sys.argv)>5 else .00042; air=[(0,V0[0]),(1,V0[0]),(6,A),(27,A),(32,A+.02e-3)]
    w=[[(0,V0[k+1]),(5+2.2*k,V0[k+1]),(5+2.2*k+4.5,F[k]*Vr[k+1]),(27,F[k]*Vr[k+1]),(35,V0[k+1]*1.5)] for k in range(NC)]
    ex=np.zeros(len(R)); nb=R[:37*36]; pod=(np.abs(nb[:,0]+.02)<.016)&(np.abs(nb[:,1])<.022)&(nb[:,2]<0); ex[:37*36][pod]=.012/pod.sum()
    ns=37*36; plug=np.r_[ns,np.arange(36)]; x0=X[ns]; PUSH=float(sys.argv[8]) if len(sys.argv)>8 else 2.0
    way=[(0,.005,0,.085,0),(17.99,.005,0,.085,0),(18,.010,0,.085,1),(21,.10,0,.084,1),(25,.225,0,.066,1),(25.1,.225,0,.066,0)]; hp=[(t,x-x0[0],y-x0[1],z-x0[2],on) for t,x,y,z,on in way]
    r=skin.run(R,T,X,end=end,frames=int(end*30),dt=dt,E=.5e6,thickness=.0008,bend=1,mu=mu,air=[air]+w,air_mode=["amount"]+["water"]*NC,solid=solid(),handle=np.r_[H,plug],nh0=len(H),gap=.0010,handle_path=hp,hf=PUSH,hk=200,water=.0483,region=(.170,float(sys.argv[7]) if len(sys.argv)>7 else .0690),extra=ex,drag=6,dragl=8,allow_crossing=True)
    print(r.note); print(r.end); print(r.sound()); print("too fast per second",[sum(l["too_fast"] for l in r.log[i:i+30]) for i in range(0,len(r.log),30)]); q=r.x[:,:37*36+2]; n0=len(q[0])
    for i in range(0,len(q),45): print("%5.1f s  newborn x %4.0f..%4.0f z %4.0f..%4.0f  middle x %4.0f  push %.1f N  L %s"%(i/30,*(1e3*np.array([q[i,:,0].min(),q[i,:,0].max(),q[i,:,2].min(),q[i,:,2].max(),q[i,:,0].mean()])),np.linalg.norm(r.log[i]['handle_N']),np.round(1e3*np.array(r.log[i]["V_L"])/1e3,2)))
    np.savez_compressed(out+".npz",x=r.x.astype(np.float32),T=T,R=R,V=np.array([l["V_L"] for l in r.log]),p=np.array([l["p_Pa"] for l in r.log]),F=np.array([l["handle_N"] for l in r.log]))
