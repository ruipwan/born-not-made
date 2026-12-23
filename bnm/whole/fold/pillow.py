import json,numpy as np,base64
g=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); F=g['forms']['parent']; print(type(F['PO']),type(F['P']),str(F['P'])[:80])
P=np.array(F['P'],float) if isinstance(F['P'],list) else None
if P is None or P.dtype==object: raise SystemExit
P=P.reshape(F['nx'],F['m'],3); 
def vol(bed,xs,tail=.12,bump=.0):
    V=0
    for i in range(F['nx']-1):
        x=P[i,0,0]; dx=P[i+1,0,0]-x
        if x>.272: continue
        pl=.107+(.272-x)*np.tan(bed) if x>xs else (.107+(.272-xs)*np.tan(bed)); 
        y,z=P[i,:,1],P[i,:,2]
        if x<xs: w=np.clip((xs-x)/tail,0,1); w=w*w*(3-2*w); pl=pl*(1-w)+z.min()*w
        k=np.argsort(z); zz=np.linspace(z.min(),max(min(pl,z.max()),z.min()),60); V+=2*np.trapezoid(np.interp(zz,z[k],y[k]),zz)*dx
    return V*1e3
for b,xs in ((0,-.285),(13.5,-.27),(18,-.2),(23,-.05),(34,.08),(34,.2)): print(b,xs,round(vol(np.radians(b),xs),1),'L')
print('x range',P[0,0,0],P[-1,0,0],'top',P[:,:,2].max(),'floor',P[:,:,2].min())
