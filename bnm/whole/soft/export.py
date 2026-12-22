"""out9.bin and final.log of soft.c to the page: birth.bin (int16, 0.02 mm, frames x stations x ring x 3) and birth.json"""
import numpy as np, json, sys, math
D='/home/claude/work/soft/'; OUT=sys.argv[1]; F=np.fromfile(D+'out9.bin',np.float32).reshape(-1,49,64,3); L=[list(map(float,l[1:].split())) for l in open(D+'final.log') if l.startswith('@')]; L=np.array(L); n=min(len(F),len(L)); F=F[:n]; L=L[:n]
R=json.loads(open(D+'final.log').read().strip().split('\n')[-1]); meta=json.load(open('meta.json')); mu={}
for f,m in (('a1.log','0.3'),('a2.log','0.5'),('a3.log','0.2')): mu[m]=json.loads(open(D+f).read().strip().split('\n')[-1])
e=F[-1]; c=e.reshape(-1,3).mean(0); ax=e[0].mean(0)-e[-1].mean(0); yaw=math.atan2(ax[1],ax[0]); zlo=float(e[...,2].min())
np.round(F/0.00002).clip(-32767,32767).astype('<i2').tofile(OUT+'/birth.bin')
json.dump(dict(nu=49,nv=64,frames=n,dt=round(float(L[1,0]-L[0,0]),4),q=0.00002,fi=meta['fi'],phase=[int(v) for v in L[:,1]],valve=np.round(L[:,2:5],4).tolist(),V_L=np.round(L[:,5],2).tolist(),p_Pa=L[:,6].tolist(),F_N=np.round(L[:,7],2).tolist(),out=np.round(L[:,8],3).tolist(),pen_mm=round(float(L[:,9].max()),1),end=[round(float(c[0]),4),round(float(c[1]),4),round(zlo,4),round(yaw,4)],result=R,by_mu=mu,cord=dict(d_mm=50,p_kPa=5.0,N=4.9)),open(OUT+'/birth.json','w'),separators=(',',':'))
print(n,'frames, end',c.round(3),'yaw deg',round(yaw*57.3,1),R)
