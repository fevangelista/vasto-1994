"""Straightens the two 2004 photos of the casa abbandonata into one front, 8.8 m wide and 13.6 m high.
Usage: casa.py <references folder> <output jpg>"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
REF,OUT=sys.argv[1:3]; W,H,P=8.8,13.6,80
nx,ny=int(W*P),int(H*P); X,Y=np.meshgrid((np.arange(nx)+.5)/P,H-(np.arange(ny)+.5)/P)
def homo(m,p):
    A=[];b=[]
    for (x,y),(u,v) in zip(m,p): A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]; b+=[u,v]
    return np.append(np.linalg.solve(np.array(A,float),np.array(b,float)),1).reshape(3,3)
def pull(name,m,p):
    im=np.asarray(Image.open(f'{REF}/{name}').convert('RGB')).astype(float); s=max(im.shape)/1400 # points were read off 1400 px views
    M=homo(m,p); w=M[2,0]*X+M[2,1]*Y+M[2,2]; u=(M[0,0]*X+M[0,1]*Y+M[0,2])/w*s; v=(M[1,0]*X+M[1,1]*Y+M[1,2])/w*s
    return np.stack([nd.map_coordinates(im[...,k],[v,u],order=1,mode='nearest') for k in range(3)],-1),v
far,_=pull('Vasto-Pasqua-2004 058 (1).jpg',[(0,9.5),(W,9.5),(0,0),(W,0)],[(379,496),(723,530),(385,932),(729,928)])
top,_=pull('Vasto-Pasqua-2004 058 (1).jpg',[(0,11.7),(W,11.7),(0,9.6),(W,9.6)],[(387,392),(711,436),(387,488),(711,522)])
near,v=pull('Vasto-Pasqua-2004 003 (1).jpg',[(0,5.2),(W,5.2),(0,0),(W,0)],[(272,224),(1144,208),(265,742),(1151,742)])
m=(Y>3)&(Y<6.5); near*=far[m].mean(0)/near[m].mean(0)
t=np.clip((7.1-Y)/.35,0,1)*(v>2); o=np.where((Y>9.55)[...,None],top,near*t[...,None]+far*(1-t[...,None]))
# the weeds at the foot: carry the brickwork above them down
g=nd.binary_dilation((Y<1.5)&(o[...,1]>o[...,0]*.97),iterations=4); door=(X>3.55)&(X<5.2)
for k in range(ny):
    y=Y[k,0]
    if y<1.5:
        src=int((H-(1.2+(1.5-y)*.33))*P); s2=int((H-(1.25+y*.3))*P); o[k]=np.where(g[k][:,None]|(y<.12),np.where(door[k][:,None],o[s2],o[src]),o[k])
# slivers of sky past the corners
for k in range(ny):
    if Y[k,0]<11.6:
        a=o[k,12:nx-12]; o[k,:12]=a[:12][::-1]; o[k,nx-12:]=a[-12:][::-1]
Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(OUT,quality=90)
