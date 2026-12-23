import json,pickle,sys,numpy as np
c=json.load(open('fold.json'))['c'];out=dict(note='joint path of the ECO62 arms in the Whole process, radians, seconds of the run; straight between poses; checked piece by piece with bnm/engine/hit.c',base=dict(x=c[0],y=c[1],z=c[2],pitch_deg=c[3],yaw_deg=c[4],tool=c[5],foot=dict(r=.045,h=.0075)))
for k in 'ABC':
    try: r=pickle.load(open(f'path_{k}.pkl','rb'))
    except Exception as e: print(k,e);continue
    T=[];Q=[];E=[]
    for i,(t,q,e) in enumerate(zip(r['t'],r['q'],r['ext'])):
        t=round(float(t),3)
        if T and t<=T[-1]: t=round(T[-1]+.002,3)
        q=[round(float(v),4) for v in q];e=round(float(e),3)
        if T and Q[-1]!=q:
            need=max(abs(x-y) for x,y in zip(q,Q[-1]))/1.2
            if t-T[-1]<need: t=round(T[-1]+need,3)      # never faster than 1.2 rad/s
        if len(T)>1 and Q[-1]==q and Q[-2]==q and E[-1]==e and E[-2]==e: T[-1]=t;continue
        T.append(t);Q.append(q);E.append(e)
    held=[dict(part=f[4],t0=round(f[0],3),t1=round(f[1],3),g0=[round(v,6) for v in np.array(f[2]).ravel()],g1=[round(v,6) for v in np.array(f[3]).ravel()],**({'wait':[0,0,0,1]} if f[4] in('as_mot1','as_mot2') else {})) for f in r['free']]
    out[k]=dict(t=T,q=[v for q in Q for v in q],e=E,bar=[[round(v,3) for v in w] for w in r['cw']],held=held,grips=[dict(part=g['part'],t0=round(g['t0'],2),t1=round(g['t1'],2)) for g in r['cr']]);print(k,len(T),'poses, held',[(h['part'],round(h['t0']),round(h['t1'])) for h in held],'bars',len(r['cw']))
P='/home/claude/born-not-made/simulator/whole-eco62/eco_path.json';json.dump(out,open(P,'w'),separators=(',',':'))
