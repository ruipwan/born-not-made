import json,sys
G=json.load(open('whole_geom.json'));t=G['tail'];print({k:v for k,v in t.items() if k in('volume_L','submerged_L','length','steel_kg','mass_empty_kg','mass_full_kg','floor_load_N','head_floor_load_N','dry_bowl_lift_N','clear_out_mm')});print(G['feed']['pouch'].get('fits'),G['feed']['pouch']['each_mL'],G['feed']['head']['total_h'])
print(G['birth']['adv_push'],G['birth']['adv_lip'],G['birth']['adv_total'],G['birth']['z_float'],G['fold2']['lens'],G['forms']['Feeler']['float_ages'][0])
P=G['forms']['parent'];print(P['outer_length'],P['outer_top'],P['corner_z'],P['gel_L'])
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
old=json.load(open('old_pass14/whole_geom.json'))
f,ax=plt.subplots(figsize=(11,4))
for g,c in((old,'#bbb'),(G,'k')):
    a=g['forms']['parent']['a'];pr=g['tail']['prof'];m=g['forms']['parent']['m'];nx=g['forms']['parent']['nx'];PO=g['forms']['parent']['PO']
    for sg in(1,-1):
        ax.plot([sg*(a-p[0])*1000 for p in pr],[p[1]*1000 for p in pr],c);ax.plot([sg*(a-p[0])*1000 for p in pr],[p[2]*1000 for p in pr],c)
    ax.plot([PO[i*m*3]*1000 for i in range(nx)],[PO[i*m*3+2]*1000 for i in range(nx)],c);ax.plot([PO[(i*m+m-1)*3]*1000 for i in range(nx)],[PO[(i*m+m-1)*3+2]*1000 for i in range(nx)],c)
ax.plot([-470,-550,-680,-760,-785,-770,-690,-600,-505],[277,262,165,100,62,35,28,12,-4],'g',lw=2,alpha=.6)
ax.set_aspect('equal');ax.grid(alpha=.3);f.savefig('/tmp/prof.png',dpi=90)
