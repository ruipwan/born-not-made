import pack,skin,numpy as np,sys
which,mu,tag=sys.argv[1],float(sys.argv[2]),sys.argv[3]; O=dict(a.split('=') for a in sys.argv[4:]); f=lambda k,d: float(O.get(k,d))
q=pack.load(which); NV=64; V0=float(skin.volume(q['start'],q['tris'])); XE=f('xe',.147); LIP=.283
X=[];V=[];bk=[];cu=[];F=[];ph=[];cr=[]; x=q['start']; va=[.6*V0]
def seg(name,end,air,hd=None,hp=None,fps=5,**k):
    global x
    r=skin.run(q['rest'],q['tris'],x,end=end,frames=int(end*fps),E=.6e6,thickness=.0026,seam=.12,bend=.25,mu=mu,extra=q['extra'],solid=q['solid'],water=.0805,region=(LIP,.103),floor=-.013,air=[(0,va[0]),(end*.8,air)],handle=hd,handle_path=hp,hf=f('hf',5),allow_crossing=True,**k)
    va[0]=air; x=r.x[-1].astype(float); n=len(r.x)-1; X.extend(r.x[:-1]); V.extend(r['V_L'][:-1]); F.extend(np.linalg.norm(r['handle_N'],axis=1)[:-1]); cr.extend(r['cross'][:-1]); ph.extend([name]*n); cu.extend(np.interp(r['t'][:-1],[k.get('cu0',9e9),k.get('cu1',9.1e9)],[0,1]))
    P=x[:-2].reshape(49,NV,3); print(tag,name,'V %.2f bow %s stern %s Fmax %.2f cross %d outside %.2f y %.3f'%(V[-1],P[0].mean(0).round(3),P[-1].mean(0).round(3),max(F[-n:]),cr[-1],(P[...,0]>LIP).mean(),P[...,1].mean()),[s for s in r.sound() if 'inertia' not in s],flush=True)
    np.savez('p_%s.npz'%tag,x=np.array(X+[x]),V=np.array(V+V[-1:]),F=np.array(F+[0]),c=np.array(cr+cr[-1:]),ph=np.array(ph+ph[-1:]),cu=np.array(cu+cu[-1:]))
    return r
def take(u0,u1,half=5): return [u*NV+(32+w)%NV for u in range(u0,u1+1) for w in range(-half,half+1)]
def carry(name,u0,u1,to,T,air,top=.03):
    h=take(u0,u1); c=x[h].mean(0); d=np.array(to)-c; n=16; hp=[(0,0,0,0,1)]
    for k in range(1,n+1):
        s=k/n; e=3*s*s-2*s**3; hp.append((1+(T-1.5)*s,d[0]*e,d[1]*e,d[2]*e+top*np.sin(np.pi*e),1))
    seg(name,T,air,h,hp)
seg('lie',3,.6*V0)
a=f('va',.35)/1000
carry('pull1',1,3,(XE,0,.16),f('T',8),a)
def nxt(back):      # the station whose top now lies this far behind the hand
    P=x[:-2].reshape(49,NV,3); return P[:,32]
P=nxt(0); print('tops after 1',P[::4].round(3).tolist())
carry('pull2',int(f('s2',18)),int(f('s2',18))+2,(XE,0,.16),f('T',8),a)
