import json,numpy as np
N=json.load(open('/tmp/nets.json'));r=np.random.default_rng(7);D=[]
n=r.random(20000);a,b=r.random((2,20000));e=r.normal(size=(20000,5))
for q in N:
    H=q['H'];w=np.array(q['w']);g=1+.5*(q['me']-.5);M,A,B=2*n-1,2*a-1,2*b-1
    x=np.stack([g*1.6*M*A,g*1.6*M*B,g*A,g*B,g*.4*M],1)+.15*e
    h=np.tanh(x@w[:H*5].reshape(H,5).T+w[H*5:H*6]);z=h@w[H*6:H*14].reshape(8,H).T+w[H*14:]
    p=np.exp(z-z.max(1,keepdims=True));p/=p.sum(1,keepdims=True);y=p@((np.arange(8)+.5)/8)
    D.append((q['js'],1-((y-n)**2).mean()/((n-.5)**2).mean()))
D=np.array(D);print(len(D),'mean js',D[:,0].mean(),'mean python',D[:,1].mean(),'corr',np.corrcoef(D.T)[0,1])
