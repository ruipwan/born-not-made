import json,numpy as np
R=json.load(open('carry.json')); out=[]
for v in R:
    a=v['pit'];x,z=-.29+.006*np.cos(a)+v['sl'],.122+.006*np.sin(a); p=[(x,z)]
    for i,q in enumerate(v['q']): a+=q; x+=.0125*np.cos(a); z+=.0125*np.sin(a); p.append((x,z))
    x+=.02*np.cos(a); z+=.02*np.sin(a); p.append((x,z)); out.append(p)
ph=[v['ph'] for v in R]; first={k:ph.index(k) for k in dict.fromkeys(ph)}; print(first,len(R),np.round(out[-1][-1],4),v['tip'])
o=np.array(out,np.float32); f=open('arm.bin','wb'); f.write(np.array([len(R),34]+[first[k] for k in ('load','rise','breathe','back','push','soft')],np.int32).tobytes()); f.write(o.tobytes()); f.close()
