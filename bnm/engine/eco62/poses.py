from plan import *
import multiprocessing as mp
q1=pickle.load(open('fold5.pkl','rb'))[0][1]
def stand(k,t):
    o=min((o for o in D[k] if docked(o)),key=lambda o:abs(o['t']-t));return o,[(e[0],e[1],(),e[3]) for e in scene_of(o)[4+len(o['h']):] if e[1][0,3]<.08]
oB,pods=stand('B',4.61*3600);oA,mot=stand('A',3*3600);oC,_=stand('C',4.65*3600)
def mk(X,Z=None):
    s=hit.Field(lo_,hi_,.004,[]);s.beyond(X)
    if Z: s.beyond(Z,2)
    return s
XS=[.3,.25,.21,.18,.15,.13,.11,.09,.07,.05,.03,.01,-.01];G=[(x,None) for x in XS]
OP=G[2:]+[(-.01,z) for z in(.34,.32,.30,.285,.27,.26,.25,.24,.23,.22)]
F0=field(None);Fa=field(docked(oA));Fb=field(docked(oB));FL={g:mk(*g) for g in set(G+OP)}
E={'open':(pods,F0,OP),'A':(mot+gel(oA),Fa,G),'B':(pods+gel(oB),Fb,G),'C':(gel(oC),Fa,G)}
START={'open':q1,'B':q1,'C':q1,'A':QR['A']}
def go(j):
    kind,seed=j;hit.lib().seed(seed);sc,f,st=E[kind];a.scene(sc);a.field(f,(0,));q=START[kind];W=[q];X=None
    for g in st:
        P,b=a.fold(q,FL[g],.004,.0025,3500)
        if b>0: break
        q=P[-1];W+=list(P[1:]);X=g
    return kind,X,q,np.array(W)
if __name__=='__main__':
    t0=time.time();B={}
    J=[(k,s) for s in range(1,40) for k in E]
    with mp.get_context('fork').Pool(2) as P:
        for k,X,q,W in P.imap_unordered(go,J):
            if X is None: continue
            key=(X[0],X[1] or 9)
            if k not in B or key<B[k][0]:
                B[k]=(key,q,W);print(k,X,np.round(q,2).tolist(),len(W),round(time.time()-t0),flush=True);pickle.dump(B,open('poses.pkl','wb'))
            if time.time()-t0>270: P.terminate();break
