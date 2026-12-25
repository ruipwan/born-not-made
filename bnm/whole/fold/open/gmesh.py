"""The open newborn as a grid: an open tube from the rim of the rear opening (u 0) to the rim of the front opening (u NU-1).
Surface: the middle of the two skins of the full grown form (whole_geom.json, forms.Feeler), without its two eye shaped openings.
A quarter of the form is a patch with four sides (middle ring, keel line, rim, crown line with the corner of the eye); a harmonic map gives a first grid, a relaxation on the surface makes the spacing even.
v 0: keel, v NV/2: crown. gmesh.npz: X (NU,NV,3), uv (the place on the exact form, for the quilt picture)"""
import json, numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
RW='/home/claude/born-not-made/simulator/whole/'
def surface(form='Feeler',ku=3,kv=3):
    F=json.load(open(RW+'whole_geom.json'))['forms'][form]; nx,m=F['nx'],F['m']; P=np.array(F['P']).reshape(nx,m,3); O=np.array(F['PO']).reshape(nx,m,3)
    M=((P+O)/2)[70:,5:]                                                        # x >= 0, y >= 0; row 5 is the keel line, then the rim
    H=np.array(F['hole'])[70:]; i0=int(np.argmax(H)); i1=len(H)-1-int(np.argmax(H[::-1]))
    return F,M,i0,i1
def quarter(NU2=71,NV2=97,ku=4,kv=4,form='Feeler'):
    F,M,i0,i1=surface(form); a,b,_=M.shape
    fi=np.linspace(0,a-1,(a-1)*ku+1); fj=np.linspace(0,b-1,(b-1)*kv+1)
    def up(A,f,ax):
        i=np.minimum(f.astype(int),A.shape[ax]-2); t=f-i; A=np.moveaxis(A,ax,0); s=(slice(None),)+(None,)*(A.ndim-1); return np.moveaxis(A[i]*(1-t)[s]+A[i+1]*t[s],0,ax)
    S=up(up(M,fi,0),fj,1); nu,nv=S.shape[:2]; 
    # the lip: the rim starts between the last closed station and the first open one; there the lip runs straight across
    V=S.reshape(-1,3); id_=np.arange(nu*nv).reshape(nu,nv); T=[]
    q=id_[:-1,:-1].ravel(); r=id_[1:,:-1].ravel(); s=id_[:-1,1:].ravel(); t=id_[1:,1:].ravel(); T=np.vstack([np.c_[q,r,s],np.c_[s,r,t]])
    # points that fall together (the tip) become one
    key=np.round(V,7); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); V2=V[first]; T=inv[T]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,2]!=T[:,0])]
    e1=V2[T[:,1]]-V2[T[:,0]]; e2=V2[T[:,2]]-V2[T[:,0]]; ar=np.linalg.norm(np.cross(e1,e2),axis=1); T=T[ar>1e-12]
    j0=id_[:,0]; k0=(i0-1)*ku; k1=i1*ku; k2=(a-2)*ku
    side=dict(mid=inv[id_[0]],keel=inv[j0[:k0+1]],rim=inv[j0[k0:k2+1]],crown=np.r_[inv[id_[:,-1]],inv[j0[k2:]][::-1]])
    return F,V2,T,side,S
def lap(V,T):
    n=len(V); I=[];J=[];W=[]
    for a,b,c in ((0,1,2),(1,2,0),(2,0,1)):
        u=V[T[:,a]]-V[T[:,c]]; w=V[T[:,b]]-V[T[:,c]]; ct=np.einsum('ij,ij->i',u,w)/np.maximum(np.linalg.norm(np.cross(u,w),axis=1),1e-14); ct=np.clip(ct,-50,50)/2; I+=[T[:,a],T[:,b],T[:,a],T[:,b]]; J+=[T[:,b],T[:,a],T[:,a],T[:,b]]; W+=[-ct,-ct,ct,ct]
    return sp.csr_matrix((np.concatenate(W),(np.concatenate(I),np.concatenate(J))),shape=(n,n))
def harm(L,fix,val):
    n=L.shape[0]; x=np.zeros(n); x[fix]=val; fr=np.setdiff1d(np.arange(n),fix); x[fr]=sl.spsolve(L[fr][:,fr].tocsc(),-(L[fr][:,fix]@x[fix])); return x
def arc(P): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
def even(P,n,f=None):
    s=arc(P); t=np.linspace(0,s[-1],n) if f is None else f*s[-1]; return np.stack([np.interp(t,s,P[:,k]) for k in range(3)],1)
def make(NU=141,NV=192,form='Feeler',it=1500):
    F,V,T,side,S=quarter(form=form); L=lap(V,T); a,b=(NU-1)//2+1,NV//2+1
    U=harm(L,np.r_[side['mid'],side['rim']],np.r_[np.zeros(len(side['mid'])),np.ones(len(side['rim']))]); W=harm(L,np.r_[side['keel'],side['crown']],np.r_[np.zeros(len(side['keel'])),np.ones(len(side['crown']))])
    f=LinearNDInterpolator(np.c_[U,W],V); gu,gw=np.meshgrid(np.linspace(0,1,a),np.linspace(0,1,b),indexing='ij'); X=f(np.c_[np.clip(gu.ravel(),1e-6,1-1e-6),np.clip(gw.ravel(),1e-6,1-1e-6)]); bad=np.isnan(X[:,0]); 
    if bad.any(): t=cKDTree(np.c_[U,W]); X[bad]=V[t.query(np.c_[gu.ravel(),gw.ravel()][bad])[1]]
    X=X.reshape(a,b,3); cv={k:V[side[k]] for k in side}; o=np.argsort(cv['mid'][:,2]) if False else None
    # curves in the order of the grid
    mid=cv['mid']; keel=cv['keel']; rim=cv['rim']; crown=cv['crown']
    # the surface as a cloud of points with normals
    D=S; du=np.gradient(D,axis=0); dw=np.gradient(D,axis=1); N=np.cross(du,dw); l=np.linalg.norm(N,axis=2,keepdims=True); ok=(l[...,0]>1e-12); C=D[ok]; CN=(N/np.maximum(l,1e-15))[ok]; tr=cKDTree(C)
    X[0]=even(mid,b); X[-1]=even(rim,b); X[:,0]=even(keel,a); X[:,-1]=even(crown,a)
    wu,wv=1.,1.
    for k in range(it):
        Y=X.copy(); Y[1:-1,1:-1]=(wu*(X[2:,1:-1]+X[:-2,1:-1])+wv*(X[1:-1,2:]+X[1:-1,:-2]))/(2*wu+2*wv)
        Q=Y[1:-1,1:-1].reshape(-1,3); d,i=tr.query(Q); Q=Q-CN[i]*np.einsum('ij,ij->i',Q-C[i],CN[i])[:,None]; X[1:-1,1:-1]=Q.reshape(a-2,b-2,3)
        # keel and crown: points slide, their spacing follows the row beside them
        if k%10==0:
            for col,cu,nb in ((0,keel,1),(-1,crown,-2)):
                s=arc(cu); _,p=cKDTree(cu).query(X[:,nb]); t=s[p]; t=np.maximum.accumulate(t); t[0]=0; t[-1]=s[-1]; t=.5*t+.5*np.linspace(0,s[-1],a); X[:,col]=np.stack([np.interp(t,s,cu[:,c]) for c in range(3)],1)
    # along every line from the middle to the rim the points stand evenly
    from scipy.interpolate import CubicSpline
    Z=np.stack([(lambda t,s: CubicSpline(s,X[:,q],axis=0)(np.linspace(0,s[-1],a)))(0,arc(X[:,q])) for q in range(b)],1); Q=Z[1:-1,1:-1].reshape(-1,3); d,i=tr.query(Q); Q=Q-CN[i]*np.einsum('ij,ij->i',Q-C[i],CN[i])[:,None]; Z[1:-1,1:-1]=Q.reshape(a-2,b-2,3); Z[:,0,1]=0; Z[:,-1,1]=0; X=Z
    return F,X,(mid,keel,rim,crown)
def full(X):
    """the quarter (x >= 0, y >= 0) mirrored to the whole grid; u from the rear rim to the front rim"""
    a,b,_=X.shape; H=np.concatenate([X[::-1]*[-1,1,1],X[1:]]); return np.concatenate([H,(H[:,-2:0:-1]*[1,-1,1])],1)
if __name__=='__main__':
    import time; t=time.time(); F,X,c=make(); G=full(X); print(G.shape,round(time.time()-t,1),'s'); np.savez('gmesh.npz',X=G)
    e1=np.linalg.norm(np.diff(G,axis=0),axis=2); e2=np.linalg.norm(np.roll(G,-1,1)-G,axis=2); print('along u mm',1000*e1.min(),1000*np.median(e1),1000*e1.max(),' round v',1000*e2.min(),1000*np.median(e2),1000*e2.max()); print('girth of rings m',e2.sum(1)[[0,1,2,5,10,20,40,70]].round(3)); print('length along keel, side, crown',e1.sum(0)[[0,24,48,72,96]].round(3))
    n=np.cross(G[2:,:]-G[:-2,:],np.roll(G,-1,1)[1:-1]-np.roll(G,1,1)[1:-1]); print('smallest area element',np.linalg.norm(n,axis=2).min()*1e6/4,'mm2')
