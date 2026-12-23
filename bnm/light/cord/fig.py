import numpy as np, json, cairocffi as cairo
Z=np.fromfile('floor.bin',np.float32).reshape(109,31); X=np.linspace(-.18,.36,109)*.6/.7
def load(fn):
    d=open(fn,'rb').read(); NX,NY,nv,_=np.frombuffer(d,np.int32,4); ids=np.frombuffer(d,np.int32,2*NX*NY,16).reshape(2,NX,NY); o=16+8*NX*NY; rec=6+3*nv; a=np.frombuffer(d,np.float32,offset=o); n=len(a)//rec; return ids,a[:n*rec].reshape(n,rec),NY
def swell(x,XF,WF=.11,ZT=.085):
    u=np.clip((XF-x)/WF,0,1); return np.where(XF-x>0,ZT*u*u*(3-2*u),-1)
b=Z[:,0].copy(); ok=b>-.5; bx,bz=X[ok],b[ok]
if __name__=="__main__":
    # litres of water in the wall
    y=np.linspace(-.105,.105,85); 
    def vol(XF): 
        V=0
        for i in np.where(ok)[0]:
            for yy in y:
                j=abs(yy)/(.005*.6/.7); k=int(j)
                if k>=30 or Z[i,k]<-.5 or Z[i,k+1]<-.5: continue
                f=Z[i,k]+(Z[i,k+1]-Z[i,k])*(j-k); s=swell(X[i],XF)*(1-(abs(yy)/.125)**4)
                if s>f: V+=(s-f)*(X[1]-X[0])*(y[1]-y[0])
        return V*1e3
    for XF in (-.05,.05,.17,.28): print("front at %d mm: %.2f L"%(1e3*XF,vol(XF)))
    ids,a,NY=load('/home/claude/work/w_d/water.bin'); S=2700; W,H=1760,1240; su=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(su); c.set_source_rgb(0,0,0); c.paint(); c.select_font_face("DejaVu Sans"); 
    for q,t in enumerate((6.0,12.0,15.0,17.2,18.6,21.0)):
        ox=60+(q%2)*880+.2*S*.75; oy=370+(q//2)*400; s=S*.75; P=lambda x,z:(ox+x*s,oy-z*s); k=int(np.argmin(abs(a[:,0]-t))); tm=a[k,0]; XF=-.16+.48*min(1,max(0,(tm-6)/14)); sw=swell(bx,XF,.14)
        c.set_source_rgba(.45,.62,.75,.10); c.rectangle(*P(.170,.048),(.36-.17)*s*.98,.055*s); c.fill()
        m=sw>bz
        if m.any():
            c.set_source_rgba(.55,.75,.9,.55); xs,zs=bx[m],np.maximum(sw[m],bz[m]); c.move_to(*P(xs[0],bz[m][0])); [c.line_to(*P(x,z)) for x,z in zip(xs,zs)]; [c.line_to(*P(x,z)) for x,z in zip(xs[::-1],bz[m][::-1])]; c.close_path(); c.fill()
        c.set_source_rgb(.8,.8,.8); c.set_line_width(5); c.move_to(*P(bx[0],bz[0])); [c.line_to(*P(x,z)) for x,z in zip(bx,bz)]; c.stroke()
        c.set_line_width(1.4); c.set_source_rgba(.6,.8,.95,.8); c.move_to(*P(.172,.048)); c.line_to(*P(.355,.048)); c.stroke()
        p=a[k,6:].reshape(-1,3); 
        for l in (0,1):
            r=p[ids[l,:,NY//2]]; c.set_source_rgb(1,1,1); c.set_line_width(4); c.move_to(*P(r[0,0],r[0,2])); [c.line_to(*P(x,z)) for x,_,z in r[1:]]; c.stroke()
        st=p[ids[0,0,NY//2]]; c.set_source_rgba(.95,.8,.5,1); c.set_line_width(3); A=(-.185,.135); c.move_to(*P(*A)); x0,z0=st[0],st[2]; c.curve_to(*P(A[0]+.06,A[1]+.02),*P(x0-.07,z0+.05),*P(x0,z0)); c.stroke(); c.arc(*P(x0,z0),6,0,6.3); c.fill()
        c.set_source_rgb(.8,.8,.8); c.set_font_size(20); c.move_to(ox-.18*s,oy-.165*s); c.show_text("%d   %.1f s"%(q+1,tm))
    su.write_to_png('/tmp/fig.png')
