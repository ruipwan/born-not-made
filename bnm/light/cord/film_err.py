import numpy as np,json,re
s=open('film2.py').read();ns={};import film_base as fb
exec("import numpy as np\n"+s[s.index("AA,BB"):s.index("def rec")],ns)
R=np.load('film_a.npy');J=json.load(open('film_a.json'))
for i,(b,n,z) in enumerate(J['rings']):
    c=ns['contour'](z-ns['ZM']);q=R[b:b+n,39:42];dd=np.linalg.norm(q[:,None,:2]-c[None],axis=2).min(1);e=np.hypot(dd,q[:,2]-z)*1e3;k=np.argmax(e);print(i,n,'mean %.2f most %.2f at %.2f of the ring'%(e.mean(),e.max(),k/n),'z err %.1f'%((q[k,2]-z)*1e3),'first 5%% %.1f'%e[:n//20].mean())
