import numpy as np
def chambers(q,cuts=(16,32)):
    """one skin, three chambers; returns the argument for the engine and the volumes of the full form in m3"""
    T=q['tris']; NV=64; N=49*64; u=np.where(T==N,0,np.where(T==N+1,48,T//NV)).mean(1); ch=np.zeros(len(T),int); W=[]
    for c in cuts: ch+=(u>c)
    X=q['rest']; V=np.zeros(len(cuts)+1); a,b,c=(X[T[:,i]] for i in range(3)); np.add.at(V,ch,np.einsum('ij,ij->i',a,np.cross(b,c))/6)
    fan=lambda R: float(sum(np.dot(X[R[i]],np.cross(X[R[(i+1)%64]],X[R].mean(0))) for i in range(64))/6)
    for k,c in enumerate(cuts):
        R=np.array([c*NV+w for w in range(NV)]); 
        # the edge w -> w+1 of the ring as it runs in the triangles of chamber k; the wall runs the other way
        e={(int(t[i]),int(t[(i+1)%3])) for t in T[ch==k] for i in range(3)}
        if (int(R[0]),int(R[1])) in e: R=R[::-1].copy()
        v=fan(R); V[k]+=v; V[k+1]-=v; W.append((R,k,k+1))
    return (ch,W),V
