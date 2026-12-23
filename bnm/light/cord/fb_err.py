import numpy as np
R=np.load('film_b.npy');z=np.load('/home/claude/work/lkJ.npz');V=z['x'][:,1332];F=z['F']
for t in (0,5,10,14,17,17.5,18,19,20,21,22,23,24,24.5,25,25.5,26,28,32,35):
    r=R[min(len(R)-1,300+int(t*60))];v=V[int(t*30)];print('%4.1f tip'%t,(1e3*r[39:42]).round(),'valve',(1e3*v).round(),'off %.0f'%(1e3*np.linalg.norm(r[39:42]-v)),'sl %.3f'%r[0],'pit,b1,b2',np.degrees([r[2],r[3:19].sum(),r[19:35].sum()]).round(),'T',r[35:39].round(),'F %.1f'%r[-1])
