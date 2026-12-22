import numpy as np, json
src=open('kin.py').read().split('# line of the strip')[0]; exec(src)
for c in (0.45,0.48,0.52,0.56):
    R=rest*(c/0.44); fa=G['forms']['Feeler']['float_ages']; dr=np.interp(c,[a['s'] for a in fa],[a['draft_mm'] for a in fa])/1000; k0=R[:,:,2].min()
    P=np.stack([-R[...,0],-R[...,1],R[...,2]-k0+WL-dr],-1); out=[]
    for XE in np.arange(0.12,0.32,0.02):
        Q=P.copy(); Q[...,0]+=XE-P[-1,:,0].mean(); d=sdf(Q); i=np.unravel_index(d.argmin(),d.shape); out.append((round(XE,2),round(1000*d.min(),1),*np.round(Q[i],2)))
    print(c,'stern z',P[-1,:,2].mean().round(3),*out,sep='\n  ')
