import pack,skin,cham,numpy as np,sys
src,i0,tag=sys.argv[1],int(sys.argv[2]),sys.argv[3]; O=dict(a.split('=') for a in sys.argv[4:]); g=lambda k,d: float(O.get(k,d)); which=O.get('body','head')
deg,mu=g('deg',20),g('mu',.2); q=pack.load(which); f=np.load(src); x=f['x'][i0].astype(float); C,VR=cham.chambers(q); K,_=q['floor']; hh=.004; gx=np.arange(-.3,.33,hh); gy=np.arange(-.2,.2001,hh); A,B=np.meshgrid(gx,gy,indexing='ij')
XL,ZL,UP,R=.262,.1015,g('up',.010),.034; lo=np.polyval(K,A); t=np.tan(np.radians(deg)); xc=np.clip((A-XL)/R,0,1); line=ZL+UP+(XL-A)*t; edge=ZL+UP-(UP+.012)*(1-np.sqrt(np.clip(1-xc**2,0,1)))-R*t*xc*(1-xc); hi=np.where(A<XL,line,edge)+g('tr',1.)*B**2*np.clip((.3-A)/.06,0,1); hi=np.where(A>.27,hi,np.maximum(hi,lo)); lo=np.where(A>.27,.08,lo); hi=np.where(A>XL+R,.08,hi); lo=np.where(A>XL+R,.08,lo); j=100; print('edge',[(round(gx[i],3),round(lo[i,50],4),round(hi[i,50],4)) for i in range(136,152,2)])
v0=np.maximum(cham.chambers(dict(q,rest=x))[1],1e-5); print(tag,'start',v0*1000,'full',VR*1000)
fi=g('fill',.92); end=g('end',26); ts=[(g('b0',99),g('b1',103)),(g('m0',99),g('m1',104)),(g('e0',99),g('e1',103))]
air=[[(0,v0[k]),(ts[k][0],v0[k]),(ts[k][1],max(v0[k],VR[k]*fi))] for k in range(3)]
c0,c1=g('c0',2),g('c1',13); L0,L1=g('l0',3),g('l1',11)
r=skin.run(q['rest'],q['tris'],x,end=end,frames=int(end*5),E=.6e6,thickness=.0026,seam=.12,bend=.25,mu=mu,extra=q['extra'],solid=q['solid'],water=.0805,region=(.283,.103),lz1=-.05,lzt0=L0,lzt1=L1,floor=-.013,air=air,chambers=C,cushion=(lo,hi,gx[0],gy[0],hh),cu0=c0,cu1=c1,allow_crossing=True,dt=g('dt',1e-4))
a=np.clip((r['t']-c0)/(c1-c0),0,1); V=r['V_L']; np.savez('s_%s.npz'%tag,x=r.x,V=V.sum(1),V3=V,cu=a*a*(3-2*a),c=r['cross'],t=r['t'],deg=deg,lz=np.interp(r['t'],[L0,L1],[.103,-.05]),lo=lo,hi=hi,gx=gx,gy=gy)
print(tag,'stern',r['lo'][::8,0].round(3),'com',r['com'][::20].round(3).tolist(),'V',V[::20].round(2).tolist(),'cross',r['cross'][::10],r.sound(),flush=True)
