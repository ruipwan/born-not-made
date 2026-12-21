import json,math,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
O='/mnt/user-data/outputs/bnm/whole/shots/'
g=json.load(open('/home/claude/born-not-made/simulator/whole/whole_geom.json')); g9=json.load(open('/mnt/user-data/outputs/bnm/whole/old_pass9/whole_geom.json'))
plt.rcParams.update({'font.size':9})
def inner(G):
    f=G['forms']['parent']; P=np.array(f['P']).reshape(f['nx'],f['m'],3); return P[:,0,0]*1000,P[:,0,2]*1000,P[:,-1,2]*1000
fig,ax=plt.subplots(2,1,figsize=(12,10))
a=ax[0]
x,lo,up=inner(g9); a.plot(x,lo,color='0.7',lw=1,label='round 9 inner floor (work floor with the step)'); a.plot(x,up,color='0.7',lw=1)
x,lo,up=inner(g); a.plot(x,lo,'k',lw=1.4,label='round 10 inner skin (rounded V, lip 105 mm at 260 mm)'); a.plot(x,up,'k',lw=1.4)
XK,ZC=565.0,272.0; R=(XK**2+ZC**2)/(2*ZC); xs=np.linspace(-XK,XK,400); a.plot(xs,R-np.sqrt(R*R-xs*xs),'r',lw=1.6,label='the bowl asked for: a circle through the corners and the bottom (radius %d mm)'%R)
for L in (105,150,166,180):
    xl=math.sqrt(R*R-(R-L)**2); a.plot([xl],[L],'ro',ms=4); a.text(xl+6,L-14,'%d mm at %d'%(L,xl),color='r',fontsize=8)
xl=math.sqrt(R*R-(R-150)**2); a.add_patch(plt.Rectangle((xl+20,150-100),188,165,fill=False,ec='tab:blue',lw=1.4)); a.text(xl+24,222,'arm base and motors:\n188 mm long, 180 mm wide,\nmust stand in the opening\nbeyond the lip',color='tab:blue',fontsize=8)
a.axvline(XK,color='0.5',ls=':'); a.text(XK+4,20,'corner',color='0.4')
a.add_patch(plt.Rectangle((362.5-98,5),188,165,fill=False,ec='tab:green',lw=1.2,ls='--')); a.text(362.5-95,175,'arm base today (363 mm)',color='tab:green',fontsize=8)
a.axhline(80.5,color='c',lw=0.7); a.text(-640,84,'water and gel 80.5 mm',color='c')
a.set_aspect('equal'); a.set_xlim(-660,800); a.set_ylim(-20,460); a.legend(loc='upper left',fontsize=8,frameon=False); a.set_title('Round 9, round 10 and the circular bowl: where the lip would sit and what the arm needs'); a.set_xlabel('mm from the middle'); a.set_ylabel('mm over the bottom')
a=ax[1]; a.axis('off')
txt=('What the numbers say (inner skin, mm over the bottom)\n\n'
 'Circle through the corners (565, 272), radius 723: lip 105 at 375, 150 at 441, 166 at 461, 180 at 477 from the middle.\n'
 'From the lip to the corner there are then 190, 124, 104 and 88 mm.\n'
 'The arm base with the two motors is 188 mm long and 180 mm wide and stands on the tail, in the opening, beyond the lip.\n'
 'The head is a spindle from above: 200 mm of width ends about 490 mm from the middle.\n\n'
 'a. Arm base moved out with the opening: the base fits only for a lip 300 mm out or less, where the circle is 65 mm high:\n'
 '   under the water line (80.5). Lip 150 to 180: the base would end 84 to 120 mm beyond the corner.\n'
 'b. Base on a tongue over the lip (lip 166, base at 182): the working arm reaches 324 mm over the base, so the lid must be\n'
 '   506 mm high at 360 mm out: crown near 680 mm (round 10: 440). The folded arm (237 mm over the base, 419 mm) cannot\n'
 '   leave under the corner (272 mm).\n'
 'c. Longer forearm or stem: does not shorten the base; the opening is still too short. Closes only with a longer head as well:\n'
 '   about corners 655 mm out (head 1.33 m), lip 140 mm at 456 mm, base at 559 mm, reach 566 mm (today 396): the moment of the\n'
 '   payload grows 1.43 times. A new arm and a new layout: not built in this round.\n'
 'd. Shorter head: makes every gap larger.\n\n'
 'So a circular lower lid with a lip at 150 to 180 mm does not close with this arm in this head. Round 10 stays on the page.\n'
 'Deeper gel and the fold pack (top at 134 mm, lip needed near 149 mm) wait for the same decision.')
a.text(0.01,0.98,txt,va='top',family='monospace',fontsize=8.6)
plt.tight_layout(); plt.savefig(O+'pass11_03_profile_overlay_and_arm_gap.png',dpi=105)
