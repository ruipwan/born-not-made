"""The newborn as a sheet with printed folds. Rest form: the full grown shell (whole_geom.json, forms.Feeler), middle surface.
Creases: NP mountain and NP valley lines from corner to corner (the seams of the double wall, 32 at the middle), zigzagging in MR rows: a Miura fold laid over the eye.
The columns of the mesh follow the creases, so every crease is a line of mesh edges."""
import json, numpy as np, math
RW='/home/claude/born-not-made/simulator/whole/'
def build(NP=16,KA=6,MR=14,KB=10,GAM=65.,TH=73.,form='Feeler'):
    G=json.load(open(RW+'whole_geom.json')); F=G['forms'][form]; nx,m=F['nx'],F['m']
    Pm=(np.array(F['P']).reshape(nx,m,3)+np.array(F['PO']).reshape(nx,m,3))/2
    NV=2*NP*KA; NU=MR*KB+1
    # stations: even spacing of the mean length between rings
    d=np.linalg.norm(np.diff(Pm,axis=0),axis=2).mean(1); s=np.r_[0,np.cumsum(d)]
    f0,f1=1.2,nx-2.2; s0,s1=np.interp([f0,f1],np.arange(nx),s); fi=np.interp(np.linspace(s0,s1,NU),s,np.arange(nx))
    def ring(f):
        i=min(nx-2,int(f)); q=Pm[i]*(1-f+i)+Pm[i+1]*(f-i); q=np.vstack([q,(q[-2:0:-1]*[1,-1,1])]); return q
    X=np.zeros((NU,NV,3)); gir=np.zeros(NU); par=np.zeros((NU,NV)); row=(s1-s0)/MR
    for u in range(NU):
        q=ring(fi[u]); c=np.vstack([q,q[:1]]); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; g=a[-1]; gir[u]=g
        z=abs(((u/KB)%2)-1)-0.5                      # zigzag, -0.5..0.5
        amp=row/math.tan(math.radians(GAM)); amp*=min(1,(g/1.30))        # the shift stays in proportion where the rings are short
        t=(np.arange(NV)/NV*g + z*amp)%g; par[u]=t/g
        X[u]=np.stack([np.interp(t,a,c[:,k]) for k in range(3)],1)
    n=NU*NV; V=np.vstack([X.reshape(-1,3),X[0].mean(0),X[-1].mean(0)]); id=lambda u,v:u*NV+v%NV
    T=[]
    for u in range(NU-1):
        for v in range(NV):
            a,b,c,e=id(u,v),id(u,v+1),id(u+1,v),id(u+1,v+1)
            if ((u//KB)%2)==0: T+= [[a,c,b],[b,c,e]]          # the short diagonal of the sheared cell
            else: T+=[[a,c,e],[a,e,b]]
    for v in range(NV): T+=[[n,id(0,v),id(0,v+1)],[n+1,id(NU-1,v+1),id(NU-1,v)]]
    T=np.array(T); 
    vol=np.einsum('ij,ij->i',V[T[:,0]],np.cross(V[T[:,1]],V[T[:,2]])).sum()/6
    if vol<0: T=T[:,[0,2,1]]
    # edges and hinges
    E={}
    for k,t in enumerate(T):
        for a,b,c in ((t[0],t[1],t[2]),(t[1],t[2],t[0]),(t[2],t[0],t[1])): E.setdefault((min(a,b),max(a,b)),[]).append((a,b,c,k))
    ed=np.array(sorted(E)); H=[]; cr=[]
    for (a,b) in map(tuple,ed):
        l=E[(a,b)]
        if len(l)!=2: continue
        # orient: first triangle has a->b
        x=l[0]; y=l[1]; p,q=x[0],x[1]; H.append([p,q,x[2],y[2]]) 
        ty=0
        if a<n and b<n:
            ua,va,ub,vb=a//NV,a%NV,b//NV,b%NV
            if va==vb and va%KA==0: ty=1 if (va//KA)%2==0 else -1          # along: mountain / valley
            elif ua==ub and ua%KB==0 and 0<ua<NU-1: pn=(min(va,vb) if abs(va-vb)==1 else NV-1)//KA; ty=2*(1 if (pn+ua//KB)%2==0 else -1)     # across: alternates from panel to panel
        cr.append(ty)
    return dict(V=V,T=T,ed=ed,H=np.array(H),cr=np.array(cr),NU=NU,NV=NV,fi=fi,gir=gir,par=par,NP=NP,KA=KA,MR=MR,KB=KB,G=G,F=F,row=row,vol=abs(vol))
def dihedral(V,H):
    a,b,c,d=(V[H[:,k]] for k in range(4)); e=b-a; e/=np.linalg.norm(e,axis=1)[:,None]+1e-15
    n1=np.cross(b-a,c-a); n2=np.cross(a-b,d-b); n1/=np.linalg.norm(n1,axis=1)[:,None]+1e-15; n2/=np.linalg.norm(n2,axis=1)[:,None]+1e-15
    return np.arctan2(np.einsum('ij,ij->i',np.cross(n1,n2),e),np.einsum('ij,ij->i',n1,n2))
