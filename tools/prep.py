"""Turns the 1994 aerial photo, elevation tiles and OpenStreetMap into the scene's data.
Usage: prep.py <folder with ortho/, dem/, osm/> <output folder> [debug folder]
Frame: metres, origin at the first house on the lane, x east, z south."""
import sys,math,json
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
SRC,OUT=sys.argv[1:3]; DBG=sys.argv[3] if len(sys.argv)>3 else None
LAT,LON=42.12929,14.70169; KX=111320*math.cos(math.radians(LAT)); KY=111132
SIZE=12288; N=2049; WN=6144; CORE=1536; CZ=-330; CN=2048
rng=np.random.default_rng(1994); osm=json.load(open(f'{SRC}/osm/big.json'))['elements']
def xz(p): return ((p['lon']-LON)*KX,(LAT-p['lat'])*KY)
# ---- terrain
def dem(z,lat,lon):
    n=2**z; x=(lon+180)/360*n*256-.5; y=(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n*256-.5
    tx0,ty0=int(x.min()//256),int(y.min()//256); tx1,ty1=int((x.max()+1)//256),int((y.max()+1)//256)
    big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
    for a in range(tx0,tx1+1):
        for b in range(ty0,ty1+1):
            im=np.asarray(Image.open(f'{SRC}/dem/{z}_{a}_{b}.png').convert('RGB')).astype(float)
            big[(b-ty0)*256:(b-ty0+1)*256,(a-tx0)*256:(a-tx0+1)*256]=im[...,0]*256+im[...,1]+im[...,2]/256-32768
    return nd.map_coordinates(big,[y-ty0*256,x-tx0*256],order=1,mode='nearest')
ax=np.linspace(-SIZE/2,SIZE/2,N); X,Z=np.meshgrid(ax,ax)
H=dem(13,LAT-Z/KY,LON+X/KX)
def grid(p): x,z=xz(p); return ((x/SIZE+.5)*(N-1),(z/SIZE+.5)*(N-1))
def lines(kind,w):
    im=Image.new('L',(N,N)); q=ImageDraw.Draw(im)
    for e in osm:
        if e['type']=='way' and e.get('tags',{}).get('natural')==kind and not (kind=='coastline' and e['geometry'][0]==e['geometry'][-1]): q.line([grid(p) for p in e['geometry']],fill=1,width=w)
    return np.asarray(im)>0
# the sea is whatever the mapped coastline leaves joined to the north-east corner
CO=1.2
lab,k=nd.label(~(lines('coastline',2)|(H>25))); sea=lab==lab[5,N-6]; sea=nd.binary_dilation(sea)
CS=SIZE/(N-1); land=(~sea).astype(float); raw=H.copy(); H=nd.gaussian_filter(np.maximum(H,CO)*land,3.5)/np.maximum(nd.gaussian_filter(land,3.5),1e-3); d=nd.distance_transform_edt(sea)*CS; dl=nd.distance_transform_edt(~sea)*CS
# cliffs: the elevation tiles blur them, so rebuild the drop between the mapped cliff edge and the shore
cl=lines('cliff',1); dk,(ky,kx)=nd.distance_transform_edt(~cl,return_indices=True); dk=dk*CS
top=nd.gaussian_filter(nd.maximum_filter(H,9),2)[ky,kx]; edge=dl[ky,kx]; seaward=dl<edge; near=(dk<170)&~sea&(edge<190)
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); t=dl/np.maximum(dl+dk,1); bt=np.minimum(.6,15/np.maximum(dl+dk,1))
low=CO+dl*.04; face=low+(np.maximum(top,low)-low)*sm((t-bt)/(1-bt)); back=top+(np.maximum(H,CO)-top)*sm(dk/70)
H=np.where(near&seaward,face,np.where(near&(dk<70),np.maximum(H,back),H))
# Punta Aderci: the tiles miss the headland and the reedy valley beside it, so they are shaped by eye from the photographs
def seg(a,b):
    vx,vz=b[0]-a[0],b[1]-a[1]; t=np.clip(((X-a[0])*vx+(Z-a[1])*vz)/(vx*vx+vz*vz),0,1); return np.hypot(X-a[0]-vx*t,Z-a[1]-vz*t),t
dv,tv=seg((-1345,-5590),(-1392,-5400)); H=np.minimum(H,np.where(dv<95,2.2+tv*5+sm((dv-18)/75)*16,1e4))
dh,_=seg((-1238,-5570),(-1172,-5592)); H=np.maximum(H,(21-_*3)*sm(1-np.maximum(dh-26,0)/62)*sm((dl-3)/15))
H=np.where(sea,-np.minimum(d*.022,18),np.maximum(H,np.minimum(CO*.5+dl*.03,2.4))); H=nd.gaussian_filter(H,.7)
if DBG: print('raw promontory',[round(float(raw[int((z/SIZE+.5)*(N-1)),int((x/SIZE+.5)*(N-1))]),1) for x,z in((-1190,-5600),(-1220,-5570),(-1180,-5560),(-1150,-5500),(-1200,-5480))])
def hat(x,z): return float(nd.map_coordinates(H,[[(z/SIZE+.5)*(N-1)],[(x/SIZE+.5)*(N-1)]],order=1)[0])
np.clip((H+50)*100,0,65535).astype('<u2').tofile(f'{OUT}/height.bin')
# ---- photo mosaics
def mosaic(name,n):
    return np.concatenate([np.concatenate([np.asarray(Image.open(f'{SRC}/ortho/{name}_{i}_{j}.jpg').convert('L')) for i in range(n)],1) for j in range(n)],0).astype(np.float32)
core=mosaic('core',2)
wide=np.concatenate([np.concatenate([np.asarray(Image.open(f'{SRC}/ortho/'+(f'wide_{i-1}_{j-1}.jpg' if 1<=i<=4 and 1<=j<=4 else f'big_{i}_{j}.jpg')).convert('L')) for i in range(6)],1) for j in range(6)],0).astype(np.float32)
def cp(x,z): return ((x/CORE+.5)*CN,((z-CZ)/CORE+.5)*CN)
def wp(x,z): return ((x/SIZE+.5)*WN,(z/SIZE+.5)*WN)
PLACES={'aderci':(-1100,-5376),'citta':(640,2000),'marina':(1900,3250)} # detailed squares away from home
WID={'primary':8,'secondary':7,'tertiary':6.5,'trunk':10,'motorway':18,'residential':5,'unclassified':5,'service':3.4,'track':2.8}
roads=[]
for e in osm:
    t=e.get('tags',{})
    if e['type']!='way' or t.get('highway') not in WID: continue
    P=[xz(p) for p in e['geometry']]; w=WID[t['highway']]
    if t.get('name')=='Via San Sisto': w=4
    roads.append((P,w,t))
lane=[r for r in roads if r[2].get('name')=='Via San Sisto'][0][0]
# the lane's northern continuation as it ran in 1994: down past the old grancia
def px94(u,v): return ((u/1400*.011+14.6965-LON)*KX,(LAT-(42.1385-v/1880*.011))*KY)
north=[(84.3,-823.4),(81.9,-832),(82.5,-845),(85,-868),(87.5,-878),(93.7,-898),(98.3,-911.7),(101.7,-920),(108.3,-935),(114.2,-950),(119.6,-961),(120.6,-971.7),(119.7,-986.7),(117.5,-1003),(112.5,-1020)] # traced on the photo, metres
def was_road(P,w): # keep only roads that show pale in the photo
    v=[]
    for (a,b),(c,d) in zip(P,P[1:]):
        for t in np.linspace(0,1,max(2,int(math.hypot(c-a,d-b)/4))):
            x,z=a+(c-a)*t,b+(d-b)*t; u,q=wp(x,z)
            if 2<u<WN-3 and 2<q<WN-3: v.append(wide[int(q)-1:int(q)+2,int(u)-1:int(u)+2].mean())
    return len(v)>0 and np.median(v)>135
kept=[r for r in roads if r[2]['highway'] in('primary','secondary','tertiary','trunk','motorway') or r[2].get('name')=='Via San Sisto' or was_road(r[0],r[1])]
def draw(shape,f,minw=1):
    im=Image.new('L',(shape*2,shape*2)); dr=ImageDraw.Draw(im); f(dr); return np.asarray(im.resize((shape,shape),Image.LANCZOS)).astype(np.float32)/255
def dr_roads(dr,to,s):
    for P,w,t in kept+[(north,2.8,{})]:
        Q=[tuple(2*c for c in to(*p)) for p in P]; W=max(2,int(round(w*s*2)))
        dr.line(Q,fill=255,width=W,joint='curve')
road=draw(CN,lambda d:dr_roads(d,cp,CN/CORE)); roadw=draw(WN,lambda d:dr_roads(d,wp,.5))
# ---- trees: dark round blobs
def blobs(im,rs,thr):
    bg=nd.uniform_filter(im,31); best=np.full(im.shape,-1e9,np.float32); bs=np.zeros(im.shape,np.float32)
    for r in rs:
        s=r/1.414; q=nd.gaussian_laplace(im,s)*s*s; m=q>best; best=np.where(m,q,best); bs=np.where(m,r,bs)
    pk=(best==nd.maximum_filter(best,5))&(best>thr)&(im<bg-6); y,x=np.nonzero(pk); return x,y,bs[y,x],best[y,x]
sm=nd.gaussian_filter(core,.8)
bx,by,br,bq=blobs(sm,[2.4,3,3.7,4.6,5.6],27)
rough=np.sqrt(np.maximum(nd.gaussian_filter(core**2,5)-nd.gaussian_filter(core,5)**2,0))
wood=nd.gaussian_filter(((nd.gaussian_filter(core,2)<46)|((nd.gaussian_filter(core,2)<66)&(rough>9))).astype(np.float32),6)
woodm=wood>.55
trees=[]
for x,y,r in zip(bx,by,br):
    if woodm[y,x] or road[y,x]>.25: continue
    trees.append([(x/CN-.5)*CORE,(y/CN-.5)*CORE+CZ,r*CORE/CN,0])
for _ in range(60000):
    x,y=rng.integers(4,CN-4,2)
    if not woodm[y,x] or road[y,x]>.1: continue
    X0,Z0=(x/CN-.5)*CORE,(y/CN-.5)*CORE+CZ
    if any(abs(t[0]-X0)<4.4 and abs(t[1]-Z0)<4.4 for t in trees[-900:]): continue
    trees.append([X0,Z0,2.6+rng.random()*1.6,1])
# ---- buildings
# read off the photo by eye, in pixels of a 1400x1880 view of 42.1275-42.1385N 14.6965-14.7075E
NEW=[(660,690,770,825),(725,965,850,1050),(330,660,356,870),(375,660,612,870),(800,1420,1160,1650),(1210,1300,1330,1400)] # built after 1994
ADD=[(821,280,24,34,-3),(757,457,30,36,-3),(1100,310,40,24,15),(1187,300,34,34,20),(1100,770,26,32,5),(1141,645,38,22,0),(1243,850,34,38,12),(1331,882,28,26,0),(1168,30,30,20,-10),(408,40,44,46,3),(250,65,42,60,3),(275,210,30,42,3),(225,190,40,26,0),(1155,418,28,20,15),(1197,415,34,22,15),(1212,1198,52,78,-28),(1325,1163,110,62,-28),(660,992,24,14,5),(1190,800,50,18,5),(1068,682,40,22,5)]
def inv94(x,z): return ((x/KX+LON-14.6965)/.011*1400,(42.1385-(LAT-z/KY))/.011*1880)
def area(P): return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(P,P[1:]+P[:1])))/2
def place_of(x,z):
    for n,(a,b) in PLACES.items():
        if abs(x-a)<CORE/2-8 and abs(z-b)<CORE/2-8: return n
# buildings around a courtyard come as an outer and inner outlines: joined here into one ring by a cut
courts=[]
for e in json.load(open(f'{SRC}/osm/courts.json'))['elements']:
    o=[m['geometry'] for m in e['members'] if m.get('role')!='inner' and m.get('geometry')]; I=[m['geometry'][:-1] for m in e['members'] if m.get('role')=='inner' and m.get('geometry')]
    if len(o)!=1 or not I or o[0][0]!=o[0][-1]: continue
    ring=o[0][:-1]; turn=lambda g:sum(a['lon']*b['lat']-b['lon']*a['lat'] for a,b in zip(g,g[1:]+g[:1]))
    for g in I:
        if turn(g)*turn(o[0][:-1])>0: g=g[::-1]
        a,b=min(((a,b) for a in range(len(ring)) for b in range(len(g))),key=lambda q:math.dist(xz(ring[q[0]]),xz(g[q[1]])))
        ring=ring[:a+1]+g[b:]+g[:b+1]+ring[a:]
    courts.append(dict(type='way',id=e['id'],tags=e['tags'],geometry=ring+ring[:1],court=1))
bld=[]; hero=None
for e in osm+courts:
    t=e.get('tags',{})
    if e['type']!='way' or 'building' not in t: continue
    P=[xz(p) for p in e['geometry']][:-1]
    if len(P)<3: continue
    cx=sum(p[0] for p in P)/len(P); cz=sum(p[1] for p in P)/len(P); A=area(P)
    if A<14 or abs(cx)>5650 or abs(cz)>5650: continue
    incore=abs(cx)<CORE/2-12 and abs(cz-CZ)<CORE/2-12
    im,to=(core,cp) if incore else (wide,wp)
    Q=[to(*p) for p in P]; x0=int(min(q[0] for q in Q)); x1=int(max(q[0] for q in Q))+1; y0=int(min(q[1] for q in Q)); y1=int(max(q[1] for q in Q))+1
    m=Image.new('L',(x1-x0+1,y1-y0+1)); ImageDraw.Draw(m).polygon([(q[0]-x0,q[1]-y0) for q in Q],fill=1); m=np.asarray(m)>0
    s=im[y0:y1+1,x0:x1+1][m[:im.shape[0]-y0,:im.shape[1]-x0]]
    mean=float(s.mean()); nt=sum(1 for u in trees if incore and min(p[0] for p in P)+1<u[0]<max(p[0] for p in P)-1 and min(p[1] for p in P)+1<u[1]<max(p[1] for p in P)-1)
    ident=e['id']; keep=mean>158 if incore else mean>(100 if place_of(cx,cz)=='citta' else 140)
    if incore and nt>=3 and mean<185: keep=False
    u,v=inv94(cx,cz)
    if incore and v>1500 and u>640 and nt<4: keep=mean>105
    if any(a<u<c and b<v<d for a,b,c,d in NEW): keep=False
    kind='house'
    if ident==362212772: keep,kind,hero=True,'hero',P
    if ident==663199758: keep,kind,P,A=True,'grancia',[(123.2,-979.3),(123.2,-970.5),(132,-970.5),(132,-979.3)],77 # only the square tower had a roof in 1994
    if t['building']=='greenhouse': kind='greenhouse'
    lv=int(float(t.get('building:levels','0') or 0))
    if keep: bld.append(dict(id=ident,p=[[round(a,2) for a in p] for p in P],k=kind,l=lv,a=round(A),c=int(incore),m=round(mean),**({'court':1} if 'court' in e else {})))
for i,(u,v,w,h,rot) in enumerate(ADD):
    x,z=px94(u,v); w*=.65/2; h*=.65/2; c,s_=math.cos(math.radians(rot)),math.sin(math.radians(rot))
    P=[[round(x+a*c-b*s_,2),round(z+a*s_+b*c,2)] for a,b in((-w,-h),(w,-h),(w,h),(-w,h))]
    bld.append(dict(id=8000+i,p=P,k='house',l=0,a=round(w*h*4),c=1,m=230))
occ=Image.new('L',(CN,CN)); od=ImageDraw.Draw(occ)
for b in bld:
    if b['c']: od.polygon([cp(*p) for p in b['p']],fill=1)
occ=nd.binary_dilation(np.asarray(occ)>0,iterations=5)
# houses the modern map lacks: compact pale patches with a cast shadow beside them
pale=nd.binary_opening((sm>205)&~occ&(road<.2),iterations=4); lab,k=nd.label(pale); extra=0
for i,sl in enumerate(nd.find_objects(lab)):
    m=lab[sl]==i+1; A=m.sum()*(CORE/CN)**2
    if not 70<A<420: continue
    y,x=np.nonzero(m); pts=np.stack([x,y],1).astype(float); best=None
    for th in np.radians(np.arange(0,90,3)):
        R=np.array([[math.cos(th),math.sin(th)],[-math.sin(th),math.cos(th)]]); q=pts@R.T; lo,hi=q.min(0)-.5,q.max(0)+.5; ar=np.prod(hi-lo)
        if best is None or ar<best[0]: best=(ar,lo,hi,R)
    ar,lo,hi,R=best; w,h=(hi-lo)*CORE/CN
    if m.sum()/ar<.7 or max(w,h)/min(w,h)>2.3 or min(w,h)<7: continue
    ring=nd.binary_dilation(np.pad(m,6),iterations=5)^nd.binary_dilation(np.pad(m,6),iterations=1)
    oy,ox=sl[0].start-6,sl[1].start-6
    if oy<0 or ox<0 or oy+ring.shape[0]>CN or ox+ring.shape[1]>CN: continue
    if np.percentile(core[oy:oy+ring.shape[0],ox:ox+ring.shape[1]][ring],15)>75: continue
    C=[np.array([a,b])@R+np.array([sl[1].start,sl[0].start]) for a,b in((lo[0],lo[1]),(hi[0],lo[1]),(hi[0],hi[1]),(lo[0],hi[1]))]
    P=[[round((c[0]/CN-.5)*CORE,2),round((c[1]/CN-.5)*CORE+CZ,2)] for c in C]
    bld.append(dict(id=9000+i,p=P,k='house',l=0,a=round(A),c=1,m=230)); od.polygon([cp(*p) for p in P],fill=1); extra+=1
fp=Image.new('L',(CN,CN)); fd=ImageDraw.Draw(fp)
for b in bld:
    if b['c']: fd.polygon([cp(*p) for p in b['p']],fill=1)
foot=np.asarray(fp)>0; near=nd.binary_dilation(foot,iterations=3)
trees=[t for t in trees if not near[int(np.clip(cp(t[0],t[1])[1],0,CN-1)),int(np.clip(cp(t[0],t[1])[0],0,CN-1))]]
# ---- ground: the photo with trees and roofs painted out
def clean(im,bad,s):
    w=(~bad).astype(np.float32); return nd.gaussian_filter(im*w,s)/np.maximum(nd.gaussian_filter(w,s),1e-3)
bad=nd.binary_dilation(sm<nd.uniform_filter(sm,31)-10,iterations=2)|near|woodm
g1,g2=clean(core,bad,2.5),clean(core,bad,9); cover=nd.gaussian_filter((~bad).astype(np.float32),2.5); ground=np.where(cover>.25,g1,g2)
hard=np.clip(nd.gaussian_filter(((ground>205)&~foot).astype(np.float32),1.6),0,1) # yards and gravel
Image.fromarray(np.stack([np.clip(ground,0,255),np.clip(road*255,0,255),np.clip(hard*200,0,255)],-1).astype(np.uint8)).save(f'{OUT}/core.png')
wsm=nd.gaussian_filter(wide,1); wbad=nd.binary_dilation(wsm<nd.uniform_filter(wsm,31)-14); wg=clean(wide,wbad,4)
wwood=nd.gaussian_filter((nd.gaussian_filter(wide,1.5)<72).astype(np.float32),4)
Image.fromarray(np.stack([np.clip(wg,0,255),np.clip(roadw*255,0,255),np.clip(wwood*255,0,255)],-1).astype(np.uint8)).resize((3072,3072),Image.LANCZOS).save(f'{OUT}/wide.png')
# far trees
wx,wy,wr,wq=blobs(nd.gaussian_filter(wide,.5),[1.2,1.6,2.1],15); far=[]
for x,y,r in zip(wx,wy,wr):
    a,b=(x/WN-.5)*SIZE,(y/WN-.5)*SIZE
    if (abs(a)<CORE/2 and abs(b-CZ)<CORE/2) or roadw[y,x]>.3 or hat(a,b)<3 or place_of(a,b): continue
    far.append([a,b,float(r)*2,1 if wwood[y,x]>.5 else 0])
rng.shuffle(far); far=far[:34000]
np.array(trees,'<f4').tofile(f'{OUT}/trees.bin'); np.array(far,'<f4').tofile(f'{OUT}/far.bin')
# ---- the detailed squares away from home: Punta Aderci, the old town, the marina
def apx(u,v): return (-1868+u*1.0971,-6144+v*1.0971)
TRACK=[apx(*p) for p in [(1092,1040),(1040,965),(1000,925),(935,892),(860,855),(790,820),(760,795),(749,765),(742,738),(725,715),(700,690),(672,660),(657,635),(648,600),(643,565),(632,552),(600,545),(560,550),(540,565),(520,595),(497,632),(487,648),(460,685),(440,706),(420,703),(408,680),(398,650),(385,610),(370,580),(350,558),(325,549),(303,551)]] # the white road, traced on the 1994 photo
DOWN=[apx(*p) for p in [(548,556),(533,540),(528,526),(520,516)]]
OLD=[(430,1700),(800,1690),(845,1800),(800,1960),(722,2045),(696,2112),(640,2168),(520,2180),(470,2060),(490,1900)]
places=dict(home=dict(c=[0,CZ]))
for idx,(name,(cx,cz)) in enumerate(PLACES.items()):
    im=mosaic(name,2); q=lambda x,z:(((x-cx)/CORE+.5)*CN,((z-cz)/CORE+.5)*CN); back=lambda u,v:((u/CN-.5)*CORE+cx,(v/CN-.5)*CORE+cz)
    if name=='marina': im[CN*9//16:]=im[CN*9//16:]  # two flights meet here
    zz,xx=np.mgrid[0:CN,0:CN]; h=nd.map_coordinates(H,[((zz/CN-.5)*CORE+cz+SIZE/2)/CS,((xx/CN-.5)*CORE+cx+SIZE/2)/CS],order=1); wet=h<.25
    more=[(TRACK,4.5,{}),(DOWN,2,{})] if name=='aderci' else []
    def dr(d):
        for P,w,t in kept+more: d.line([tuple(2*c for c in q(*p)) for p in P],fill=255,width=max(2,int(round(w*CN/CORE*2))),joint='curve')
    rd=draw(CN,dr); s1=nd.gaussian_filter(im,.8); fpm=Image.new('L',(CN,CN)); fd=ImageDraw.Draw(fpm)
    for b in bld:
        if b['c']==0 and place_of(*b['p'][0])==name: b['c']=idx+2; fd.polygon([q(*p) for p in b['p']],fill=1)
    ft=np.asarray(fpm)>0; nr=nd.binary_dilation(ft,iterations=7 if name=='citta' else 3); gap=5.2 if name=='aderci' else 7.4
    if name=='citta':
        ol=Image.new('L',(CN,CN)); ImageDraw.Draw(ol).polygon([q(*p) for p in OLD],fill=1); rd=np.maximum(rd,((np.asarray(ol)>0)).astype(np.float32))
    ro=np.sqrt(np.maximum(nd.gaussian_filter(im**2,5)-nd.gaussian_filter(im,5)**2,0)); g2_=nd.gaussian_filter(im,2)
    wd=nd.gaussian_filter((((g2_<46)|((g2_<62)&(ro>9)))&~nr).astype(np.float32),5)>.55; tr=[]
    lone=(rd<.25) if name!='citta' else (rd<.25)
    for x,y,rr,_q in zip(*blobs(s1,[2.4,3,3.7,4.6,5.6],27)):
        if wd[y,x] or not lone[y,x] or wet[y,x] or nr[y,x] or h[y,x]<1.6: continue
        a,b=back(x,y); tr.append([a,b,rr*CORE/CN,0])
    taken=set()
    for _ in range(50000):
        x,y=rng.integers(4,CN-4,2)
        if not wd[y,x] or rd[y,x]>.1 or wet[y,x] or nr[y,x] or h[y,x]<2.5: continue
        a,b=back(x,y); key=(int(a//gap),int(b//gap))
        if key in taken: continue
        taken.add(key); tr.append([a,b,2.4+rng.random()*1.6,1])
    bad=nd.binary_dilation(s1<nd.uniform_filter(s1,31)-10,iterations=2)|nr|wd; c1,c2=clean(im,bad,2.5),clean(im,bad,9); cov=nd.gaussian_filter((~bad).astype(np.float32),2.5); gr=np.where(cov>.25,c1,c2)
    hd=np.clip(nd.gaussian_filter(((gr>205)&~ft&(h>3.4)).astype(np.float32),1.6),0,1)
    if name=='aderci': hd*=0; gr=np.clip((gr-60)*1.0+88,0,255)
    Image.fromarray(np.stack([np.clip(gr,0,255),np.clip(rd*255,0,255),np.clip(hd*200,0,255)],-1).astype(np.uint8)).save(f'{OUT}/core_{name}.png')
    np.array(tr,'<f4').tofile(f'{OUT}/trees_{name}.bin'); places[name]=dict(c=[cx,cz]); print(name,'trees',len(tr),'buildings',sum(1 for b in bld if b['c']==idx+2),'height',round(float(h.min()),1),round(float(h.max()),1))
shore=[]
for e in osm:
    if e.get('tags',{}).get('natural')=='coastline' and e['geometry'][0]!=e['geometry'][-1]:
        P=[xz(p) for p in e['geometry']]; P=[p for p in P if abs(p[0]-1900)<760 and abs(p[1]-3250)<760]
        if len(P)>1: shore.append([[round(a,1) for a in p] for p in P])
# ---- skyline beyond the map: the Maiella and the Apennines, with the earth's curve
hz=[]; h0=hat(0,0)
for az in np.radians(np.arange(0,360,.25)):
    r=np.geomspace(6300,85000,420); la=LAT+r*math.cos(az)/KY; lo=LON+r*math.sin(az)/KX
    e=dem(9,la,lo); ang=(e-r*r*.87/(2*6371000)-h0-2)/r; ang[e<3]=-1; i=int(ang.argmax()); hz+= [round(float(ang[i]),5),round(float(r[i]/1000),1)]
json.dump(dict(places=places,track=[[round(a,1) for a in p] for p in TRACK],shore=shore,lane=[[round(a,2) for a in p] for p in lane],north=[[round(a,2) for a in p] for p in north],bld=bld,horizon=hz,
  roads=[dict(p=[[round(a,1) for a in p] for p in P],w=w) for P,w,t in kept if any(abs(a)<620 and abs(b-CZ)<700 for a,b in P)]),open(f'{OUT}/scene.json','w'),separators=(',',':'))
print('h0',round(h0,1),'trees',len(trees),'far',len(far),'buildings',len(bld),'core',sum(b['c'] for b in bld),'extra',extra,'roads',len(kept),'/',len(roads),'peak',max(hz[::2]),np.argmax(hz[::2])*.25)
if DBG:
    im=Image.fromarray(core.astype(np.uint8)).convert('RGB'); q=ImageDraw.Draw(im)
    for b in bld:
        if b['c']: q.polygon([cp(*p) for p in b['p']],outline=(255,220,0) if b['id']<99999 else (255,50,40))
    for x,z,r,k_ in trees:
        u,v=cp(x,z); rr=r*CN/CORE; q.ellipse([u-rr,v-rr,u+rr,v+rr],outline=(60,255,120) if k_==0 else (60,160,255))
    q.line([cp(*p) for p in north],fill=(255,0,255)); im.save(f'{DBG}/dbg.png'); im.crop((700,1000,1500,1800)).save(f'{DBG}/dbgc.png')
    Image.open(f'{OUT}/core.png').resize((1024,1024)).save(f'{DBG}/dbgg.png')
