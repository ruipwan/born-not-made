import json,math,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
O='/mnt/user-data/outputs/bnm/whole/shots/'
g=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); g9=json.load(open('/mnt/user-data/outputs/bnm/whole/old_pass9/whole_geom.json'))
def prof(G):
    f=G['forms']['parent']; nx,m=f['nx'],f['m']; PO=np.array(f['PO']).reshape(nx,m,3); return PO[:,0,0]*1000,PO[:,0,2]*1000,PO[:,-1,2]*1000
plt.rcParams.update({'font.size':9})
fig,ax=plt.subplots(figsize=(11,4.6)); x,lo,up=prof(g9); ax.plot(x,lo,color='0.6',lw=1.2,label='Round 9 outer skin (lower lid and upper lid)'); ax.plot(x,up,color='0.6',lw=1.2)
f9=g9['forms']['parent']; P9=np.array(f9['P']).reshape(f9['nx'],f9['m'],3); ax.plot(P9[:,0,0]*1000,P9[:,0,2]*1000,color='0.6',lw=0.8,ls=':',label='Round 9 inner floor (work floor and level shelf: the step)')
x,lo,up=prof(g); ax.plot(x,lo,'k',lw=1.6,label='Round 10 outer skin'); ax.plot(x,up,'k',lw=1.6); f=g['forms']['parent']; P=np.array(f['P']).reshape(f['nx'],f['m'],3); ax.plot(P[:,0,0]*1000,P[:,0,2]*1000,'k:',lw=0.9,label='Round 10 inner floor (parallel to the outer skin)')
ax.axhline(80.5,color='c',lw=0.7); ax.text(-640,84,'water 80.5 mm',color='c'); ax.plot([260,-260],[105,105],'r+',ms=9); ax.text(268,96,'lip 105 mm at 260 mm',color='r')
ax.set_aspect('equal'); ax.set_xlabel('mm from the middle'); ax.set_ylabel('mm over the inner floor'); ax.legend(loc='upper right',fontsize=8,frameon=False); ax.set_title('Side profiles on the middle line: round 9 and round 10'); ax.set_ylim(-40,600); plt.tight_layout(); plt.savefig(O+'pass10_03_lower_lid_profile_round9_round10.png',dpi=110); plt.close()
# pack and reach
F2=g['fold2']; L=f['lid']; zl=lambda x: math.sqrt(L['h']**2+(L['m']*abs(x)/L['xk'])**2)-L['h']
fig,ax=plt.subplots(1,2,figsize=(13,5.2))
a=ax[0]; nx,m=f['nx'],f['m']; hw=np.array([P[i,:,1].max() for i in range(nx)])*1000; xs=P[:,0,0]*1000; a.plot(xs,hw,'k',lw=1); a.plot(xs,-hw,'k',lw=1)
for sg,c in ((1,'tab:blue'),(-1,'tab:orange')):
    bx=sg*362.5; th=np.linspace(0,2*np.pi,300)
    for r,ls in ((186,':'),(396,'-')): a.plot(bx+r*np.cos(th),r*np.sin(th),color=c,lw=0.8,ls=ls)
    a.plot([bx],[0],'s',color=c); a.text(bx-40,18,'arm base',color=c,fontsize=8)
def box(a,l,w,c,lab,ls='-'): a.plot([-l/2,l/2,l/2,-l/2,-l/2],[-w/2,-w/2,w/2,w/2,-w/2],color=c,ls=ls,lw=1.5,label=lab)
box(a,174.5,189.6,'0.5','pack of the bowl study, 175 x 190 x 79 mm (drawn on the page)','--'); b=F2['best']; box(a,b['pack_mm'][0],b['pack_mm'][1],'r','best fold of the present head: %d along, %d across: %d x %d x %d mm'%(b['along'],b['across'],*b['pack_mm']))
a.set_aspect('equal'); a.set_xlim(-620,620); a.set_ylim(-330,330); a.legend(fontsize=7.5,loc='lower center',frameon=False); a.set_title('Plan: reach of each arm (186 to 396 mm from the base) and the pack'); a.set_xlabel('mm')
a=ax[1]; xx=np.linspace(-330,330,400); a.plot(xx,[zl(v/1000)*1000 for v in xx],'k',lw=1.4,label='floor of the bowl (the lower lid)'); a.axhline(105,color='r',lw=0.8); a.text(-325,108,'lip 105 mm',color='r'); a.axhline(99.7,color='c',lw=0.8); a.text(120,88,'gel with the print 99.7 mm',color='c')
a.add_patch(plt.Rectangle((-87.25,2.6),174.5,79.2,fill=False,ec='0.5',ls='--',lw=1.4)); a.add_patch(plt.Rectangle((-b['pack_mm'][0]/2,b['bottom_mm']),b['pack_mm'][0],b['pack_mm'][2],fill=False,ec='r',lw=1.6)); a.text(-b['pack_mm'][0]/2+6,b['top_mm']-14,'needed: bottom %d, top %d mm, %d layers of %.2f mm'%(b['bottom_mm'],b['top_mm'],b['layers'],2*F2['double_wall_flat_mm']/2),color='r',fontsize=8)
a.set_xlim(-330,330); a.set_ylim(-10,170); a.set_aspect('equal'); a.set_title('Section on the middle line: the present head does not fit under the lip (a lip near %d mm would be needed)'%F2['lip_needed_mm'],fontsize=9); a.set_xlabel('mm from the middle'); a.set_ylabel('mm')
plt.tight_layout(); plt.savefig(O+'pass10_05_pack_layout_and_print_reach.png',dpi=110)
