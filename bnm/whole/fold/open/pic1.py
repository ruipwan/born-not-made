import os; os.environ['KB']='5'
import numpy as np
from calm import calm
from omesh import *
from calm import calm
from view import view
from PIL import Image,ImageDraw,ImageFont
T=build()['T']; F=np.load('gmesh.npz')['X'].reshape(-1,3); x=calm(np.load('k6.npz')['x'],2,1,2,2.5); x=x-[0,0,x[:,2].min()]; F=F-[0,0,F[:,2].min()]
s=2; W,H=720,400; ims=[]
for az,el in ((-90,4),(-36,-12)):
    a=np.asarray(view(F,T,scale=690*s,az=az,el=el,W=W*s,H=H*s,c=(0,0,.19)),float); b=np.asarray(view(x,T,scale=690*s,az=az,el=el,W=W*s,H=H*s,c=(0,0,.11)),float); ims+=[b,a]
out=Image.new('RGB',(W*2,H*2+70),(0,0,0))
for k,im in enumerate(ims): out.paste(Image.fromarray(im.astype(np.uint8)).resize((W,H),Image.LANCZOS),((k%2)*W,(k//2)*H))
d=ImageDraw.Draw(out)
import glob
fp=[f for f in glob.glob('/usr/share/fonts/**/*',recursive=True) if 'CJK' in f and f.endswith(('ttc','otf','ttf'))]; print(fp[:3]); ft=ImageFont.truetype(fp[0],26) if fp else ImageFont.load_default()
d.text((W/2,H*2+34),'折叠的 baby，48 × 20 × 21 cm',fill=(200,200,196),font=ft,anchor='mm'); d.text((W*1.5,H*2+34),'长大后，92 × 40 × 40 cm（同一比例）',fill=(200,200,196),font=ft,anchor='mm'); out.save('/tmp/baby_openings.png')
