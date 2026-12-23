import sys,json,numpy as np
sys.path.insert(0,'/home/claude/work/bnm/engine'); import hit
R='/home/claude/born-not-made/simulator/'
g=json.load(open('/tmp/eco/geo.json')); ME=json.load(open(R+'eco62.json'))
def M(n): v=g[n]; return hit.Mesh(np.array(v['V']).reshape(-1,3),np.array(v['T']).reshape(-1,3))
SK={n:M(n) for n in('skin','lip','deck','feed','head')}
def rpy(r,p,y):
    c,s=np.cos,np.sin; X=np.array([[1,0,0],[0,c(r),-s(r)],[0,s(r),c(r)]]);Y=np.array([[c(p),0,s(p)],[0,1,0],[-s(p),0,c(p)]]);Z=np.array([[c(y),-s(y),0],[s(y),c(y),0],[0,0,1]]);return Z@Y@X
ORG=[];LIM=[]
for j in ME['joints']:
    T=np.eye(4);T[:3,:3]=rpy(*j['rpy']);T[:3,3]=j['xyz'];ORG.append(T);LIM.append((j['lower']+.02,j['upper']-.02)); assert j['axis'][2]==1
LINKS=[M('link_'+n) for n in ME['links']]
def base(x,y,z,p,w=0): T=np.eye(4);T[:3,:3]=rpy(0,np.radians(p),0)@rpy(0,0,np.radians(w));T[:3,3]=(x,y,z);return T
def arm(B,L=.085,selfgap=.0,stem=True):
    a=hit.Arm(B,ORG,LIM,selfgap)
    for i,m in enumerate(LINKS): a.body(m,i,name=['base','link1','link2','link3','link4','link5','link6'][i])
    a.body(hit.box(.03,.04,.052,(0,0,.004)),6,name='head')
    if stem: a.body(hit.rod(.0045,.0045,.03,L),6,name='nozzle')
    return a
SEAT=hit.rod(.062,.056,-.0305,-.0005,40)
