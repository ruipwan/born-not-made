"""side and front view of frames with the parent's section, gel and water"""
import sys,numpy as np,json
from lk import *
from PIL import Image,ImageDraw
from omesh import headsdf
D,hb=headsdf()
def prof():
    J=0; X=hb[0]+hb[3]*np.arange(D.shape[0]); Z=hb[2]+hb[3]*np.arange(D.shape[2]); return X,Z,D[:,0,:]
def draw(x,W=760,H=330,sc=780,c=(.17,0,.16),T=None,zi=None):
    im=view(x,T,scale=sc,az=-90,el=0,W=W,H=H,c=c); im=Image.fromarray(im) if not isinstance(im,Image.Image) else im; d=ImageDraw.Draw(im); X,Z,S=prof()
    px=lambda a,b:(W/2+(a-c[0])*sc,H/2-(b-c[2])*sc)
    A=np.asarray(im).copy(); xs=(np.arange(W)-W/2)/sc+c[0]; zs=c[2]-(np.arange(H)-H/2)/sc
    from scipy.ndimage import map_coordinates
    XX,ZZ=np.meshgrid(xs,zs); s=map_coordinates(S,[(XX-hb[0])/hb[3],(ZZ-hb[2])/hb[3]],order=1,mode='constant',cval=1); A[(s<.0005)&(s>-.02)]=[90,140,200]
    im=Image.fromarray(A); d=ImageDraw.Draw(im); d.line([px(-.45,.103),px(.27,.103)],fill=(120,120,60)); d.line([px(.29,.0805),px(.9,.0805)],fill=(60,120,160)); return np.asarray(im)
if __name__=='__main__':
    T=build()['T']; a=frames(sys.argv[1]); K=[int(v) for v in sys.argv[2].split(',')]; ims=[]
    for k in K:
        k=min(k,len(a)-1) if k>=0 else len(a)+k; x=a[k]; print(k,x.min(0).round(3),x.max(0).round(3)); ims+=[draw(x,T=T),view(x,T,scale=780,az=-52,el=28,W=620,H=330,c=(.17,0,.16))]
    w=[760,620]; Hh=330; out=Image.new('RGB',(sum(w),Hh*len(K)))
    for i,im in enumerate(ims): out.paste(Image.fromarray(np.asarray(im)),(0 if i%2==0 else w[0],Hh*(i//2)))
    out.save('/tmp/a.png')
