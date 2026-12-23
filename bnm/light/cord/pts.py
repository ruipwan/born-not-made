import json,numpy as np
R=json.load(open('carry.json'))
for k in range(29,len(R),75):
    v=R[k]; a=v['pit'];x,z=-.284+v['sl'],.122;pts=[]
    for i,q in enumerate(v['q']): 
        a+=q; x+=.0125*np.cos(a); z+=.0125*np.sin(a); pts.append((round(1e3*x),round(1e3*z)))
    print(k,v['ph'],pts[::4],pts[-1])
