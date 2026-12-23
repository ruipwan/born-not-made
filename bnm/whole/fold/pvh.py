import sys,numpy as np
from view import *; from mesh import *
M=build(); T=M['T']; n=len(M['V']); G=M['G']
P=G['forms']['parent']; nx,m=P['nx'],P['m']; A=np.array(P['PO']).reshape(nx,m,3); q=np.arange(nx*m).reshape(nx,m); Tq=[]
pt=P['port']; wo=lambda x: np.interp(x,pt['wo_x'],pt['wo_w'],left=0,right=0)
for i in range(nx-1):
    for j in range(m-1):
        c=A[i:i+2,j:j+2].mean((0,1))
        if abs(c[0])>pt['wo_x'][0] and c[1]<wo(abs(c[0])) and c[2]>0.10: continue
        Tq+=[[q[i,j],q[i+1,j],q[i,j+1]],[q[i,j+1],q[i+1,j],q[i+1,j+1]]]
HV=A.reshape(-1,3); HT=np.array(Tq)
def scene(x,back=0,az=-90,el=0,**k): return view(x,T,az=az,el=el,extra=(HV-[back,0,0],HT),**k)
if __name__=='__main__':
    a=np.fromfile(sys.argv[1],np.float32); a=a[:len(a)//(3*n)*3*n].reshape(-1,n,3); print(len(a)); ims=[]
    kw=dict(scale=float(sys.argv[3]),c=(float(sys.argv[4]),0,.17),W=640,H=300); bk=np.zeros(len(a))
    if len(sys.argv)>5: bk=np.load(sys.argv[5])['back']
    for k in [int(v) for v in sys.argv[2].split(',')]: k=min(k,len(a)-1); ims+=[scene(a[k],bk[min(k,len(bk)-1)],**kw),scene(a[k],bk[min(k,len(bk)-1)],az=-50,el=28,**kw)]
    sheet(ims,2,'/tmp/a.png')
