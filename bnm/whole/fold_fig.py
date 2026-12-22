import json,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
G=json.load(open('whole_geom.json'));F2=G['fold2'];L=G['fold']['pack_layers'];rg=G['growth2']['rings'];n=2.3
plt.rcParams.update({'font.size':9,'font.family':'DejaVu Sans'})
f=plt.figure(figsize=(13,8.2));a=f.add_axes([.04,.55,.44,.38]);b=f.add_axes([.54,.55,.42,.38]);c=f.add_axes([.04,.07,.26,.36]);d=f.add_axes([.37,.07,.6,.36])
x=np.linspace(-1,1,300);k=np.sqrt(np.clip(1-np.abs(x)**n,0,1))
for q in range(-8,9):
    t=q/8; cr=abs(q)==4
    m=np.ones_like(x,bool) if q%4==0 else (k>.62 if q%2 else k>.35)
    a.plot(x[m]*470,(205*k*np.sin(t*np.pi/2))[m],color='#c22' if cr else '#777',lw=2 if cr else .7)
a.plot(x*470,205*k,'k',lw=1.4);a.plot(x*470,-205*k,'k',lw=1.4)
for r in rg: kk=np.sqrt(1-abs(r)**n);a.plot([r*470]*2,[-205*kk,205*kk],color='#26c',lw=2)
a.set_title('1  The body from above: 32 seams, corner to corner');a.set_aspect('equal');a.axis('off')
Ln=F2['flat_body_mm'][0];w=F2['panel_width_mm']/2;b.fill_between((x+1)/2*Ln,-w*k,w*k,color='#eee',ec='k')
for q in range(-4,5): m=k>(.62 if q%2 else .35) if q else k>0; b.plot(((x+1)/2*Ln)[m],(w*k*q/4)[m],color='#999',lw=.6)
s=0
for g in F2['segments_mm'][:-1]: s+=g;kk=np.sqrt(1-abs(2*s/Ln-1)**n);b.plot([s,s],[-w*kk,w*kk],color='#26c',lw=2)
s=0
for g in F2['segments_mm']: b.text(s+g/2,-w-28,f'{g} mm',ha='center');s+=g
b.text(0,w+12,'stern');b.text(Ln,w+12,'bow',ha='right');b.set_title(f"2  Folded flat on the 4 red creases: a strip, 4 panels thick, {F2['panel_width_mm']} mm wide");b.set_aspect('equal');b.axis('off')
yy=[0,1,2,3];W=1
for i,(nm,z) in enumerate(zip(('floor','side','roof','side'),yy)): c.plot([-W,W],[z,z],'k',lw=4,solid_capstyle='butt');c.text(0,z+.14,nm,ha='center')
def arc(xc,z0,z1,sg): t=np.linspace(-np.pi/2,np.pi/2,40);c.plot(xc+sg*np.cos(t)*(z1-z0)*.12,(z0+z1)/2+(z1-z0)/2*np.sin(t),color='#c22',lw=3)
arc(W,0,1,1);arc(-W,1,2,-1);arc(W,2,3,1);arc(-W,0,3,-1);c.set_xlim(-1.6,1.5);c.set_ylim(-.4,3.6);c.axis('off');c.set_title('3  Across the strip: one closed ring, 4 folds')
lk=.105/.283**2;xx=np.linspace(-.29,.29,200);d.plot(xx*1000,lk*xx**2*1000,'k',lw=1.5);d.axhline(103,color='#39b',lw=1.2);d.text(-285,105,'gel 103 mm',color='#39b')
for i,(xh,_,z,ws) in enumerate(L): d.add_patch(plt.Rectangle((-xh*1000,z*1000),2*xh*1000,1.5,color='#555'));d.add_patch(plt.Rectangle((-xh*1000,z*1000+2.0),2*xh*1000,1.5,color='#555'))
P=L[F2['pod_layer']];d.add_patch(plt.Rectangle((-40,P[2]*1000+3.5),104,9,color='#e8a33d'));d.text(66,P[2]*1000+5,'pod',color='#b06d00')
for j in range(3):
    z0=L[4*j+3][2]*1000+1.7;z1=L[4*j+4][2]*1000+1.7;xe=(L[4*j+4][0])*1000*(1 if j%2==0 else -1);t=np.linspace(-np.pi/2,np.pi/2,30);d.plot(xe+np.sign(xe)*np.cos(t)*5,(z0+z1)/2+(z1-z0)/2*np.sin(t),color='#26c',lw=2)
d.set_xlim(-290,290);d.set_ylim(0,115);d.set_xlabel('mm from the middle of the head');d.set_ylabel('mm (height x 2.5)');d.set_title(f"4  Printed folded in the gel: {F2['layers']} panels, 0.5 mm of gel inside each wall, 1 mm between panels, top {F2['top_mm']} mm")
for q in('top','right'): d.spines[q].set_visible(False)
f.savefig('shots/pass16_fold_pattern.png',dpi=130,facecolor='w')
