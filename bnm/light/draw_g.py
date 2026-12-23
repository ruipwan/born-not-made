# draw frames of the one line test: every ring as a line over the simulated sheet, seen in perspective (cairo)
import sys, numpy as np, cairocffi as cairo, cv2
fn,out=sys.argv[1],sys.argv[2]; frames=[int(x) for x in sys.argv[3].split(',')]; cols=int(sys.argv[4]) if len(sys.argv)>4 else 3; W,H=int(sys.argv[5]) if len(sys.argv)>5 else 640,int(sys.argv[6]) if len(sys.argv)>6 else 420; eye=np.array([float(x) for x in (sys.argv[7] if len(sys.argv)>7 else '0.42,-0.5,0.34').split(',')]); tgt=np.array([float(x) for x in (sys.argv[8] if len(sys.argv)>8 else '0,0,0.015').split(',')])
d=open(fn,'rb').read(); NJ,NI,NR,NB=np.frombuffer(d,np.int32,4); pos=16; F=[]
while pos<len(d):
    fr=[]
    for m in range(NB):
        on=np.frombuffer(d,np.int32,1,pos)[0]; pos+=4
        if on: fr.append(np.frombuffer(d,np.float32,2*NJ*NI*3,pos).reshape(2,NJ,NI,3).astype(float)); pos+=2*NJ*NI*12
        else: fr.append(None)
    on=np.frombuffer(d,np.int32,1,pos)[0]; pos+=4; c=None
    if on: c=np.frombuffer(d,np.float32,NR*3,pos).reshape(NR,3).astype(float); pos+=NR*12
    F.append((fr,c))
f=tgt-eye; f/=np.linalg.norm(f); r=np.cross(f,[0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f); foc=1.55*H
def pr(P): q=P-eye; z=q@f; return np.stack([W/2+foc*(q@r)/z,H/2-foc*(q@u)/z],-1)
L=np.array([-0.3,-0.35,0.9]); L/=np.linalg.norm(L)
def sheet(ctx,S,a,tone,ring=True):
    N=np.cross(np.gradient(S,axis=0),np.gradient(S,axis=1)); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-12; N*=np.sign(N[...,2:3]+1e-9); V=eye-S; V/=np.linalg.norm(V,axis=-1,keepdims=True); nd=np.abs((N*V).sum(-1)); sh=0.35+0.65*np.clip(N@L,0,1); fr=(1-nd)**2.5; p=pr(S); z=((S-eye)@f)
    cells=[(z[j:j+2,i:i+2].mean(),j,i) for j in range(NJ-1) for i in range(NI-1)]; cells.sort(reverse=True)
    for _,j,i in cells:
        q=[p[j,i],p[j+1,i],p[j+1,i+1],p[j,i+1]]; s=sh[j:j+2,i:i+2].mean(); k=fr[j:j+2,i:i+2].mean(); al=min(1,a+0.55*k); g=tone*s+0.5*k; ctx.move_to(*q[0]); [ctx.line_to(*x) for x in q[1:]]; ctx.close_path(); ctx.set_source_rgba(g,g,g,al); ctx.fill()
def rings(ctx,S,al,lw,n=9):
    # lines at equal distance from the rim, taken from the across index: ring k runs along i=k on one side and back on the other
    for k in range(0,NI//2+1):
        j0=int(round(k*0.9)); 
        a=np.concatenate([S[j0:NJ-j0,k],S[j0:NJ-j0,NI-1-k][::-1],S[j0:j0+1,k]]); p=pr(a); ctx.move_to(*p[0]); [ctx.line_to(*x) for x in p[1:]]; ctx.set_source_rgba(1,1,1,al*(1 if k else 1.6)); ctx.set_line_width(lw); ctx.stroke()
tiles=[]
for k in frames:
    k=min(k,len(F)-1); fr,c=F[k]; su=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); x=cairo.Context(su); x.set_source_rgb(0,0,0); x.paint(); x.set_antialias(cairo.ANTIALIAS_DEFAULT)
    P,N=fr
    # mirror image in the water
    for B in (P,N):
        if B is None: continue
        M=B.copy(); M[...,2]=-M[...,2]-0.004; p=M[1]; rings(x,p,0.05,0.7)
    if P is not None: sheet(x,P[0],0.10,0.35); rings(x,P[0],0.10,0.6)
    if N is not None: sheet(x,N[0],0.25,0.6); sheet(x,N[1],0.45,0.95); rings(x,N[1],0.5,0.7)
    if c is not None:
        p=pr(c); x.move_to(*p[0]); [x.line_to(*q) for q in p[1:]]; x.set_source_rgba(1,1,1,0.95); x.set_line_width(2.0); x.stroke()
    if P is not None: sheet(x,P[1],0.13,0.55); rings(x,P[1],0.24,0.7)
    x.set_source_rgba(1,1,1,.7); x.set_font_size(12); x.move_to(10,H-10); x.show_text('%.1f s'%(k/6.0)); im=np.frombuffer(su.get_data(),np.uint8).reshape(H,W,4)[:,:,:3].copy(); tiles.append(im)
while len(tiles)%cols: tiles.append(np.zeros((H,W,3),np.uint8))
cv2.imwrite(out,np.vstack([np.hstack(tiles[i:i+cols]) for i in range(0,len(tiles),cols)]),[cv2.IMWRITE_JPEG_QUALITY,90]); print(len(F),'frames')
