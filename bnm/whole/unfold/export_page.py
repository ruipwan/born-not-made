import pack,skin,json,numpy as np,os
OUT='/tmp/nw/'; OLD='/tmp/w58/simulator/whole/'; NU,NV=49,64; Q=2.5e-5; LIP=.283
def kab(A,B):
    a=A[:,:2]-A[:,:2].mean(0); b=B[:,:2]-B[:,:2].mean(0); return float(np.arctan2((a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum(),(a*b).sum()))
for which in ('head','tail'):
    n='birth' if which=='head' else 'birth_tail'; J=json.load(open(OLD+n+'.json')); B=np.fromfile(OLD+n+'.bin','<i2').reshape(-1,NU,NV,3)*J['q']; q=pack.load(which); rest=q['rest'][:NU*NV]
    off=np.array(J['end'][:3])-B[-1].reshape(-1,3).mean(0); yo=kab(rest,B[-1].reshape(-1,3)); print(which,'old end',J['end'],'old yaw against rest',round(np.degrees(yo),2),'off',off.round(4))
    s=np.load('s_H.npz' if which=='head' else 's_T0.npz'); X=s['x'][:,:NU*NV]; yaw=[np.degrees(kab(rest,x.astype(float))-yo) for x in X]; st=[x[-NV:,0].min() for x in X]
    if which=='head': last=112; p=np.load('p_H.npz'); X=np.concatenate([p['x'][:95,:NU*NV],X[:last+1]]); n0=95; V=np.r_[p['V'][:95],s['V'][:last+1]]; F=np.r_[p['F'][:95],np.zeros(last+1)]; cr=np.r_[p['c'][:95],s['c'][:last+1]]
    else:
        ok=[i for i in range(88,len(X)) if st[i]>.285]; last=min(ok,key=lambda i:abs(yaw[i])); X=X[:last+1]; n0=0; V=s['V'][:last+1]; F=np.zeros(last+1); cr=s['c'][:last+1]
    V=V.astype(float); V[0]=1000*q_v if (q_v:=float(skin.volume(q['start'],q['tris']))) else V[0]
    if n0: V[n0]=V[n0-1]
    cu=np.r_[np.zeros(n0),s['cu'][:last+1]]; lz=np.r_[np.full(n0,.103),s['lz'][:last+1]]; Y=np.radians(yaw[last]); G=X.reshape(-1,NU,NV,3).astype(float); m=X[-1].astype(float).mean(0); c,sn=np.cos(Y),np.sin(Y); e=[m[0]+c*off[0]-sn*off[1],m[1]+sn*off[0]+c*off[1],m[2]+off[2],Y]
    print(which,'last',last,'yaw deg',round(yaw[last],1),'stern',round(st[last],3),'x max',G[...,0].max().round(3),'crossings pull/out',cr[:n0].max() if n0 else 0,cr[n0:].max(),'end',np.round(e,4),'V',V[[0,-1]].round(2))
    N=len(G); hand=np.zeros((N,3)); 
    if n0:
        t=lambda i,u:G[i,u][:,[(32+w)%NV for w in range(-5,6)]].reshape(-1,3).mean(0)
        for i in range(N): hand[i]=t(i,slice(1,4)) if i<55 else t(min(i,94),slice(18,21))
        for i in range(15): hand[i]=hand[15]+[0,0,.05*(1-i/15)]
    else: hand[:]=G[0].mean((0,1))
    i1=n0 if n0 else 40; i2=n0+58 if n0 else 62; ph=[0]*i1+[1]*(i2-i1)+[2]*(N-i2)
    J2={k:J[k] for k in ('kind','nu','nv','fi','lip','fold_mm','ply','hull','mL','rod_m','mass_kg') if k in J}
    J2.update(frames=N,dt=.2,q=Q,phase=ph,back=[0]*N,valve=hand.round(4).tolist(),out=(G[...,0]>LIP).mean((1,2)).round(3).tolist(),F_N=F.round(2).tolist(),V_L=V.round(2).tolist(),cu=np.round(cu,4).tolist(),lz=np.round(lz,4).tolist(),cross=cr.tolist(),end=np.round(e,4).tolist(),mu=.1,pen_mm=2.2 if which=='head' else 3.2,floor=dict(K=q['floor'][0].tolist(),deg=18,XL=.262,ZL=.1015,UP=.010,R=.034,tr=1.0))
    json.dump(J2,open(OUT+n+'.json','w'),separators=(',',':')); np.round(G/Q).astype('<i2').tofile(OUT+n+'.bin'); assert np.abs(G/Q).max()<32767; print(os.path.getsize(OUT+n+'.bin'),N,'i1',i1,'i2',i2)
# the volume under the swollen floor, inside the shell of the parent
lo,hi=s['lo'],s['hi']; gx,gy=s['gx'],s['gy']; Z=q['Z']; D,xs,ys,zs=Z['D'],Z['xs'],Z['ys'],Z['zs']; h=xs[1]-xs[0]; vol=0
for i,x in enumerate(gx):
    if x>.283: continue
    a=int((x-xs[0])/h)
    if a<0 or a>=len(xs): continue
    for j,y in enumerate(gy):
        b=int(abs(y)/h)
        if b>=len(ys): continue
        k=(zs>lo[i,50]-.0)&(zs<hi[i,j])&(D[a,b]>0); vol+=k.sum()*h*.004**2
print('litres under the floor',1000*vol)
