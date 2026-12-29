"""Cuts the 1994 aerial photo into map tiles and gathers the names to write on them.
Usage: map.py <folder with ortho/, osm/> <data folder, already filled by prep.py>
Writes <data>/map/: 0.jpg (whole map, 8 m a pixel), 1_i_j.jpg (2 m), 2_i_j.jpg (0.75 m, city and Punta Aderci), map.json."""
import sys,math,json,os,glob,re
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC,OUT=sys.argv[1:3]; M=f'{OUT}/map'; os.makedirs(M,exist_ok=True)
LAT,LON=42.12929,14.70169; KX=111320*math.cos(math.radians(LAT)); KY=111132; SIZE=12288; WN=6144
def xz(p): return ((p['lon']-LON)*KX,(LAT-p['lat'])*KY)
def warm(a): # the grey photo on slightly warm paper, a little lighter in the shadows
    v=np.clip(np.asarray(a,np.float32)/255,0,1)**.86; lo=np.array([22,20,17]); hi=np.array([255,250,238]); return Image.fromarray((lo+(hi-lo)*v[...,None]).astype(np.uint8))
def mean(a,m,s): return nd.gaussian_filter(a*m,s)/np.maximum(nd.gaussian_filter(m,s),1e-4)
wide=np.concatenate([np.concatenate([np.asarray(Image.open(f'{SRC}/ortho/'+(f'wide_{i-1}_{j-1}.jpg' if 1<=i<=4 and 1<=j<=4 else f'big_{i}_{j}.jpg')).convert('L')) for i in range(6)],1) for j in range(6)],0)
# The flights leave the open sea black, white or in odd-toned blocks. Offshore, even the tone out and fill what was never photographed.
H=np.fromfile(f'{OUT}/height.bin','<u2').reshape(2049,2049)/100.-50; wet=np.asarray(Image.fromarray((H<-.05).astype(np.float32)).resize((WN,WN),Image.BILINEAR))>.5
none=nd.binary_opening((wide<4)|(wide>251),iterations=6)&wet; none=nd.binary_dilation(none,iterations=10)&wet; off=nd.distance_transform_edt(wet[::4,::4])*8; off=np.asarray(Image.fromarray(off.astype(np.float32)).resize((WN,WN),Image.BILINEAR)); TONE=62
seen=(wet&~none).astype(np.float32); low=mean(wide.astype(np.float32),seen,14); mix=np.clip((off-25)/170,0,1); mix=mix*mix*(3-2*mix)
calm=np.clip((off-200)/320,0,1); calm[int((-5450/SIZE+.5)*WN):int((-4600/SIZE+.5)*WN),int((300/SIZE+.5)*WN):int((1200/SIZE+.5)*WN)]=0 # ripples fade out to sea, but not around the harbour walls
def sea(a,lo,mi,no,ca): # keeps the ripples, piers and rocks, drops the flight's own tone
    a=a.astype(np.float32); return np.clip(np.where(no,TONE,TONE*ca+(a+(TONE-lo)*mi)*(1-ca)),0,255).astype(np.uint8)
raw=wide; wide=sea(raw,low,mix,none,calm)
warm(Image.fromarray(wide).resize((1536,1536),Image.LANCZOS)).save(f'{M}/0.jpg',quality=84)
for i in range(6):
    for j in range(6): warm(wide[j*1024:(j+1)*1024,i*1024:(i+1)*1024]).save(f'{M}/1_{i}_{j}.jpg',quality=80)
fine=[]; [os.remove(f) for f in glob.glob(f'{M}/2_*.jpg')]
for f in sorted(glob.glob(f'{SRC}/ortho/map_*.jpg')):
    i,j=map(int,re.findall(r'map_(\d+)_(\d+)',f)[0]); a=np.asarray(Image.open(f).convert('L'))
    s=np.s_[j*384:(j+1)*384,i*384:(i+1)*384]
    if none[s].mean()>.3 or wet[s].all(): continue # open sea or no photo
    up=lambda q:np.asarray(Image.fromarray(q[s].astype(np.float32)).resize((1024,1024),Image.BILINEAR)); a=sea(a,up(low),up(mix),up(none)>.5,up(calm))
    warm(a).save(f'{M}/2_{i}_{j}.jpg',quality=82); fine.append([i,j])
# ---- streets: a name goes on only if the street shows pale in the 1994 photo or runs between houses that stood then
scene=json.load(open(f'{OUT}/scene.json')); hs=np.array([np.mean(b['p'],0) for b in scene['bld']]); w=wide.astype(np.float32)
BIG={'motorway':0,'trunk':0,'primary':1,'secondary':1,'tertiary':2}
def pts(P,step=8):
    o=[]
    for (a,b),(c,d) in zip(P,P[1:]):
        for t in np.linspace(0,1,max(2,int(math.hypot(c-a,d-b)/step))): o.append((a+(c-a)*t,b+(d-b)*t))
    return o
def stood(P,t):
    q=[p for p in pts(P) if abs(p[0])<SIZE/2-8 and abs(p[1])<SIZE/2-8]
    if not q: return False
    if t['highway'] in BIG: return True
    v=[w[int((z/SIZE+.5)*WN)-1:int((z/SIZE+.5)*WN)+2,int((x/SIZE+.5)*WN)-1:int((x/SIZE+.5)*WN)+2].mean() for x,z in q]
    return np.median(v)>135 or np.mean([np.hypot(hs[:,0]-x,hs[:,1]-z).min()<32 for x,z in q])>.6
ways={}; seen=dropped=0
for e in json.load(open(f'{SRC}/osm/big.json'))['elements']:
    t=e.get('tags',{}); n=t.get('name')
    if e['type']!='way' or not n or t.get('highway') not in ('motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','pedestrian','track','footway','steps','service'): continue
    if re.search(r'^(Accesso|Ciclabile)',n): continue
    P=[xz(p) for p in e['geometry']]; seen+=1
    if P[0]==P[-1] or not (n=='Via San Sisto' or stood(P,t)): dropped+=1; continue
    ways.setdefault(n,[]).append((P,BIG.get(t['highway'],3)))
def join(L):
    L=[list(p) for p in L]; go=True
    while go:
        go=False
        for a in range(len(L)):
            for b in range(len(L)):
                if a==b: continue
                for q in (L[b],L[b][::-1]):
                    if math.dist(L[a][-1],q[0])<1: L[a]+=q[1:]; del L[b]; go=True; break
                if go: break
            if go: break
    return L
def thin(P): # drop points that hardly bend the line
    if len(P)<3: return P
    (a,b),(c,d)=P[0],P[-1]; L=math.hypot(c-a,d-b) or 1; D=[abs((x-a)*(d-b)-(z-b)*(c-a))/L for x,z in P[1:-1]]; k=int(np.argmax(D))
    return [P[0],P[-1]] if D[k]<2 else thin(P[:k+2])[:-1]+thin(P[k+1:])
streets=[]
for n,L in ways.items():
    for P in join([p for p,_ in L]): streets.append([n,min(k for _,k in L),[[round(x),round(z)] for x,z in thin(P)]])
streets.sort(key=lambda s:(s[1],-sum(math.dist(a,b) for a,b in zip(s[2],s[2][1:]))))
json.dump(dict(size=SIZE,fine=fine,streets=streets),open(f'{M}/map.json','w'),separators=(',',':'),ensure_ascii=False)
print('fine tiles',len(fine),'named ways',seen,'dropped',dropped,'streets',len(streets),'names',len(ways),'MB',round(sum(os.path.getsize(f) for f in glob.glob(f'{M}/*'))/1e6,1))
