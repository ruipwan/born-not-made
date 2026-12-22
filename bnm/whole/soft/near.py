"""least room between the newborn (rest form, scaled) and the head of the parent body, on every pose of /tmp/poses.json; negative: overlap"""
src=open('kin.py').read().split('# line of the strip')[0]; exec(src); out=[]
for t,px,py,pw,nx,ny,nz,nw,sc in json.load(open('/tmp/poses.json')):
    R=rest*(sc/0.44); P=np.stack([-R[...,0],-R[...,1],R[...,2]+nz],-1); c,s_=np.cos(nw),np.sin(nw); X=nx+c*P[...,0]-s_*P[...,1]-px; Y=ny+s_*P[...,0]+c*P[...,1]-py; c,s_=np.cos(pw),np.sin(pw); Q=np.stack([c*X+s_*Y,-s_*X+c*Y,P[...,2]],-1)
    d=sdf(Q); inside=(np.abs(Q[...,0])<0.449)&(np.abs(Q[...,1])<ys.max()); d=np.where(inside,d,9); out.append((round(1000*float(d.min()),1),round(t)))
out.sort(); print(out[:12]); print('contacts',[o for o in out if o[0]<8][:40]); b=json.load(open('birth.json')); b['near_mm']=out[0][0]; json.dump(b,open('birth.json','w'))
