import numpy as np, ctypes, os
from PIL import Image
L=ctypes.CDLL(os.path.dirname(os.path.abspath(__file__))+'/rast.so')
def view(x,T,az=-55,el=22,W=700,H=420,scale=600,c=(0,0,.19),extra=None):
    a,e=np.radians([az,el]); r=np.array([-np.sin(a),np.cos(a),0]); f=np.array([np.cos(a)*np.cos(e),np.sin(a)*np.cos(e),np.sin(e)]); u=np.cross(f,r)
    if extra is not None: T=np.vstack([T,extra[1]+len(x)]); x=np.vstack([x,extra[0]])
    p=x-np.array(c); q=np.stack([p@r*scale+W/2,p@u*scale+H/2,p@f*scale],1).astype(np.float32); im=np.zeros((H,W,3),np.uint8); T=np.ascontiguousarray(T.astype(np.int32)); q=np.ascontiguousarray(q)
    L.rast(q.ctypes.data_as(ctypes.c_void_p),len(q),T.ctypes.data_as(ctypes.c_void_p),len(T),W,H,im.ctypes.data_as(ctypes.c_void_p),None); return im
def sheet(ims,cols,fn): 
    h,w,_=ims[0].shape; r=(len(ims)+cols-1)//cols; o=np.zeros((r*h,cols*w,3),np.uint8)
    for k,i in enumerate(ims): o[(k//cols)*h:(k//cols+1)*h,(k%cols)*w:(k%cols+1)*w]=i
    Image.fromarray(o).save(fn)
