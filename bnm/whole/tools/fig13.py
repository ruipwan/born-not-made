import json,math,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
O='/mnt/user-data/outputs/bnm/whole/shots/'; B='/mnt/user-data/outputs/bnm/whole/'
g=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); g9=json.load(open(B+'old_pass9/whole_geom.json')); g10=json.load(open(B+'old_pass10/whole_geom.json')); g12=json.load(open(B+'old_pass12/whole_geom.json'))
plt.rcParams.update({'font.size':9})
def inner(G):
    f=G['forms']['parent']; P=np.array(f['P']).reshape(f['nx'],f['m'],3); return P[:,0,0]*1000,P[:,0,2]*1000,P[:,-1,2]*1000
f=g['forms']['parent']; lip=f['port']['lip_z_mm']; x0=f['lid']['x0']*1000; R=f['lid']['r']*1000
fig,a=plt.subplots(figsize=(12.5,5.6))
for G,c,lw,lab in ((g9,'0.78',1,'round 9'),(g10,'0.55',1,'round 10'),(g12,'tab:brown',1,'round 12 (circle, radius 400 mm)'),(g,'k',1.8,'round 13: shallow arc through the lip')):
    x,lo,up=inner(G); a.plot(x,lo,color=c,lw=lw,label=lab+' (inner skin)'); a.plot(x,up,color=c,lw=lw)
a.axhline(80.5,color='c',lw=0.7); a.text(-590,84,'water 80.5',color='c'); a.axhline(g['gel_z'][1]*1000,color='tab:olive',lw=0.7); a.text(-590,g['gel_z'][1]*1000+3,'gel with the print %d'%(g['gel_z'][1]*1000),color='tab:olive')
for sg in (1,-1):
    a.plot([sg*x0],[lip],'r+',ms=10); bx=sg*362.5; th=np.linspace(0,np.pi,200)
    a.add_patch(plt.Rectangle((min(sg*285,sg*430),5),145,94,fill=False,ec='tab:blue',lw=1)); a.add_patch(plt.Rectangle((min(sg*306,sg*399),98),93,66,fill=False,ec='tab:blue',lw=1))
    for r,ls in ((186,':'),(396,'--')): a.plot(bx+r*np.cos(th),110+r*np.sin(th)*0+0*th,alpha=0)
a.text(x0+8,lip-16,'lip %.0f mm at %d'%(lip,x0),color='r'); a.text(292,170,'arm base and motors\n(in the nose of the tail)',color='tab:blue',fontsize=8)
for sg,c in ((1,'tab:blue'),(-1,'tab:orange')):
    bx=sg*362.5; a.annotate('',xy=(bx-sg*396,20),xytext=(bx-sg*186,20),arrowprops=dict(arrowstyle='<->',color=c)); a.text(bx-sg*300-60,26 if sg>0 else 6,'reach 186 to 396 mm',color=c,fontsize=8)
a.set_aspect('equal'); a.set_xlim(-620,620); a.set_ylim(-20,570); a.legend(loc='upper right',fontsize=8,frameon=False); a.set_xlabel('mm from the middle'); a.set_ylabel('mm over the bottom'); a.set_title('Side profiles on the middle line: rounds 9, 10, 12 and 13')
plt.tight_layout(); plt.savefig(O+'pass13_03_profile_overlay.png',dpi=110); plt.close()
F2=g['fold2']; b=F2['best']; P=np.array(f['P']).reshape(f['nx'],f['m'],3); zl=lambda x: f['lid']['k']*x*x/1000
fig,ax=plt.subplots(1,2,figsize=(13,5))
a=ax[0]; hw=np.array([P[i,:,1].max() for i in range(f['nx'])])*1000; xs=P[:,0,0]*1000; a.plot(xs,hw,'k',lw=1); a.plot(xs,-hw,'k',lw=1)
for sg,c in ((1,'tab:blue'),(-1,'tab:orange')):
    bx=sg*362.5; th=np.linspace(0,2*np.pi,300)
    for r,ls in ((186,':'),(396,'-')): a.plot(bx+r*np.cos(th),r*np.sin(th),color=c,lw=0.8,ls=ls)
    a.plot([bx],[0],'s',color=c)
l,w=b['pack_mm'][0],b['pack_mm'][1]; a.plot([-l/2,l/2,l/2,-l/2,-l/2],[-w/2,-w/2,w/2,w/2,-w/2],'r',lw=1.6); a.plot([0,0],[-w/2,w/2],'r:',lw=1)
a.set_aspect('equal'); a.set_xlim(-560,560); a.set_ylim(-300,300); a.set_title('Plan: the pack %d x %d mm, one half for each arm (seam on the middle)'%(l,w)); a.set_xlabel('mm')
a=ax[1]; xx=np.linspace(-300,300,400); a.plot(xx,[zl(v) for v in xx],'k',lw=1.4); a.axhline(lip,color='r',lw=0.8); a.text(-295,lip+3,'lip %.0f mm'%lip,color='r'); a.axhline(g['gel_z'][1]*1000,color='tab:olive',lw=0.8); a.text(120,g['gel_z'][1]*1000-10,'gel %d mm'%(g['gel_z'][1]*1000),color='tab:olive'); a.axhline(80.5,color='c',lw=0.6)
a.add_patch(plt.Rectangle((-l/2,b['bottom_mm']),l,b['pack_mm'][2],fill=False,ec='r',lw=1.6)); a.text(-l/2+5,b['bottom_mm']+8,'%d layers, %d to %d mm: over the lip'%(b['layers'],b['bottom_mm'],b['top_mm']),color='r',fontsize=8); a.add_patch(plt.Rectangle((-l/2,b['bottom_mm']),l,b['pack_mm'][2]/2,fill=False,ec='g',lw=1.2,ls='--')); a.text(-l/2+5,b['bottom_mm']+b['pack_mm'][2]/2-10,'half of the layers (one of two prints)',color='g',fontsize=8)
a.set_xlim(-300,300); a.set_ylim(-10,170); a.set_aspect('equal'); a.set_title('Section: the pack against the gel and the lip'); a.set_xlabel('mm from the middle')
plt.tight_layout(); plt.savefig(O+'pass13_06_pack_layout_and_print_reach.png',dpi=110)
