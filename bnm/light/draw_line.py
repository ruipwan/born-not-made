# pictures of the one line test: the line itself, wound in rings, over the simulated sheet (cairo). args: file out frames cols W H eye target
import sys, numpy as np, cairocffi as cairo, cv2
fn,out=sys.argv[1],sys.argv[2]; frames=[int(x) for x in sys.argv[3].split(',')]; cols=int(sys.argv[4]); W,H=int(sys.argv[5]),int(sys.argv[6]); eye=np.array([float(x) for x in sys.argv[7].split(',')]); tgt=np.array([float(x) for x in sys.argv[8].split(',')])
d=open(fn,'rb').read(); NJ,NI,NR,NB=np.frombuffer(d,np.int32,4); pos=16; LAY=[]
for m in range(2):
    X=np.frombuffer(d,np.float32,NJ*NI,pos).reshape(NJ,NI).astype(float); pos+=4*NJ*NI; Y=np.frombuffer(d,np.float32,NJ*NI,pos).reshape(NJ,NI).astype(float); pos+=4*NJ*NI; q=np.frombuffer(d,np.float32,4,pos).astype(float); pos+=16; LAY.append((X,Y,q))
F=[]
while pos<len(d):
    fr=[]
    for m in range(NB):
        on=np.frombuffer(d,np.int32,1,pos)[0]; pos+=4
        if on: fr.append(np.frombuffer(d,np.float32,2*NJ*NI*3,pos).reshape(2,NJ,NI,3).astype(float)); pos+=2*NJ*NI*12
        else: fr.append(None)
    on=np.frombuffer(d,np.int32,1,pos)[0]; pos+=4; c=None
    if on: c=np.frombuffer(d,np.float32,NR*3,pos).reshape(NR,3).astype(float); pos+=NR*12
    F.append((fr,c))
PIT=0.0025
def ringpts(q,dd,n=72):
    a1,a2,b,front=q; dd=dd+front; out=[]
    for sgy in (1,-1):
        R1=(a1*a1+b*b)/(2*b); c1=R1-b; R2=(a2*a2+b*b)/(2*b); c2=R2-b; t1=np.sqrt(max((R1-dd)**2-c1*c1,0)); t2=np.sqrt(max((R2-dd)**2-c2*c2,0)); s=np.linspace(-1,1,n); s=np.sign(s)*(1-(1-np.abs(s))**1.25); x=np.where(s<0,s*t2,s*t1); y=np.where(x<0,np.sqrt(np.maximum((R2-dd)**2-x*x,0))-c2,np.sqrt(np.maximum((R1-dd)**2-x*x,0))-c1); p=np.stack([x,sgy*np.maximum(y,0)],-1); out.append(p if sgy>0 else p[::-1])
    P=np.concatenate(out)
    for _ in range(3): P=0.5*P+0.25*(np.roll(P,1,0)+np.roll(P,-1,0))
    return P
def cub(t): return np.stack([-.5*t+t*t-.5*t**3,1-2.5*t*t+1.5*t**3,.5*t+2*t*t-1.5*t**3,-.5*t*t+.5*t**3],-1)
MAP={}
def mapping(m):
    if m in MAP: return MAP[m]
    X,Y,q=LAY[m]; hw=q[2]-q[3]; R=[]; n=int(hw/PIT); xs=X[:,0]
    for k in range(n):
        P=ringpts(q,(k+.5)*PIT); x=np.clip(P[:,0],xs[0],xs[-1]); j=np.clip(np.searchsorted(xs,x)-1,0,NJ-2); u=(x-xs[j])/(xs[j+1]-xs[j]); w=Y[j,-1]*(1-u)+Y[j+1,-1]*u; t=np.clip((P[:,1]/w+1)*.5*(NI-1),0,NI-1-1e-6); i=t.astype(int); R.append((j,u,i,t-i))
    MAP[m]=R; return R
def samp(S,r):
    j,u,i,v=r; cu,cv_=cub(u),cub(v); o=np.zeros((len(j),3))
    for a in range(4):
        for b in range(4): o+=(cu[:,a]*cv_[:,b])[:,None]*S[np.clip(j+a-1,0,NJ-1),np.clip(i+b-1,0,NI-1)]
    return o
f=tgt-eye; f/=np.linalg.norm(f); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u_=np.cross(r,f); foc=1.9*H
def pr(P): q=P-eye; z=q@f; return np.stack([W/2+foc*(q@r)/z,H/2-foc*(q@u_)/z],-1)
Lg=np.array([-.25,-.2,.95]); Lg/=np.linalg.norm(Lg)
def film(x,S,a,tone):
    N=np.cross(np.gradient(S,axis=0),np.gradient(S,axis=1)); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12; N*=np.sign(N[...,2:3]+1e-9); V=eye-S; V/=np.linalg.norm(V,axis=-1,keepdims=True); nd=np.abs((N*V).sum(-1)); sh=.4+.6*np.clip(N@Lg,0,1); fr=(1-nd)**3; p=pr(S); z=((S-eye)@f); C=[(z[j:j+2,i:i+2].mean(),j,i) for j in range(NJ-1) for i in range(NI-1)]; C.sort(reverse=True)
    for _,j,i in C:
        q=[p[j,i],p[j+1,i],p[j+1,i+1],p[j,i+1]]; c0=np.mean(q,0); q=[c0+(a_-c0)*1.04 for a_ in q]; s=sh[j:j+2,i:i+2].mean(); k=fr[j:j+2,i:i+2].mean(); al=min(1,a+.5*k); g=min(1,tone*s+.45*k); x.move_to(*q[0]); [x.line_to(*b) for b in q[1:]]; x.close_path(); x.set_source_rgba(g,g,g,al); x.fill()
def lines(x,m,S,al,lw):
    N=np.cross(np.gradient(S,axis=0),np.gradient(S,axis=1)); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12; N*=np.sign(N[...,2:3]+1e-9)
    for r_ in mapping(m):
        P=samp(S,r_); n=samp(N,r_); sh=.35+.65*np.clip(n@Lg,0,1); V=eye-P; V/=np.linalg.norm(V,axis=-1,keepdims=True); sh=np.minimum(1,sh+.5*(1-np.abs((n*V).sum(-1)))**2); p=pr(P); K=len(p); st=6
        for a in range(0,K,st):
            b=[(a+q)%K for q in range(st+1)]; x.move_to(*p[b[0]]); [x.line_to(*p[q]) for q in b[1:]]; x.set_source_rgba(1,1,1,al*sh[b].mean()); x.set_line_width(lw); x.stroke()
tiles=[]
for k in frames:
    k=min(k,len(F)-1); fr,c=F[k]; su=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); x=cairo.Context(su); x.set_source_rgb(0,0,0); x.paint(); P,N=fr
    for m,Bd in enumerate(fr):
        if Bd is None: continue
        M=Bd.copy(); M[...,2]=-M[...,2]-.004; lines(x,m,M[1],.06,.8)
    if P is not None: film(x,P[0],.10,.3); lines(x,0,P[0],.16,.7)
    if N is not None: film(x,N[0],.3,.55); lines(x,1,N[0],.2,.8); film(x,N[1],.42,.85); lines(x,1,N[1],.75,1.0)
    if P is not None: film(x,P[1],.10,.5); lines(x,0,P[1],.42,.9)
    tiles.append(np.frombuffer(su.get_data(),np.uint8).reshape(H,W,4)[:,:,:3].copy())
while len(tiles)%cols: tiles.append(np.zeros((H,W,3),np.uint8))
cv2.imwrite(out,np.vstack([np.hstack(tiles[i:i+cols]) for i in range(0,len(tiles),cols)]),[cv2.IMWRITE_JPEG_QUALITY,92]); print(len(F),'frames')
