# Uso único: calcula barrio, subte, trenes y colectivos cercanos con datos abiertos del GCBA.
import json,csv,math,sys,collections
G,OUT=sys.argv[1],sys.argv[2]
def dist(a,b,c,d):
    r=math.radians; x=math.sin(r(c-a)/2)**2+math.cos(r(a))*math.cos(r(c))*math.sin(r(d-b)/2)**2
    return 12742000*math.asin(math.sqrt(x))
C={}
for l in open(G+'/coords.txt'):
    k,v=l.strip().split('|')
    if v: p=v.split(';')[0].split(); C[k]=(float(p[-2]),float(p[-1]))
if len(sys.argv)>3: C['cacodelphia']=tuple(map(float,sys.argv[3].split(',')))
load=lambda f:json.load(open(G+'/'+f))['features']
sub,tren,bar=load('subte.geojson'),load('tren.geojson'),load('barrios.geojson')
def polys(g): return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
def inside(lat,lon,ring):
    r=False;j=len(ring)-1
    for i in range(len(ring)):
        xi,yi=ring[i][:2];xj,yj=ring[j][:2]
        if (yi>lat)!=(yj>lat) and lon<(xj-xi)*(lat-yi)/(yj-yi)+xi:r=not r
        j=i
    return r
stops=[]
for r in csv.DictReader(open(G+'/paradas.csv',encoding='utf-8-sig',errors='replace')):
    try: stops.append((float(r['Coord_Y'].replace(',','.')),float(r['Coord_X'].replace(',','.')),{r['L%d'%i].strip() for i in range(1,7) if r.get('L%d'%i,'').strip()}))
    except Exception: pass
res={}
for k,(la,lo) in C.items():
    s=sorted((round(dist(la,lo,f['geometry']['coordinates'][1],f['geometry']['coordinates'][0])),f['properties']['linea'],f['properties']['estacion']) for f in sub)
    t=sorted((round(dist(la,lo,f['geometry']['coordinates'][1],f['geometry']['coordinates'][0])),f['properties']['linea'],f['properties']['nombre']) for f in tren)
    b=next((f['properties']['nombre'] for f in bar if any(inside(la,lo,p[0]) for p in polys(f['geometry']))),None)
    bus=set()
    for a,o,L in stops:
        if dist(la,lo,a,o)<=300: bus|=L
    near=[];seen=set()
    for d,l,e in s:
        if l not in seen and (d<1600 or not near): near.append([l,e,d]);seen.add(l)
    res[k]=dict(lat=la,lon=lo,barrio=b,subte=near[:3],tren=[[l.split(',')[0].strip(),n,d] for d,l,n in t if d<1200][:1],colectivos=sorted(bus,key=lambda x:(int(''.join(c for c in x if c.isdigit()) or 999),x)))
json.dump(res,open(OUT+'/geo.json','w'),ensure_ascii=False,indent=1)
# mapa: proyección simple a un viewBox de 1000 de ancho
xs=[c[0] for f in bar for p in polys(f['geometry']) for c in p[0]];ys=[c[1] for f in bar for p in polys(f['geometry']) for c in p[0]]
x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys);kx=math.cos(math.radians(-34.6));S=1000/((x1-x0)*kx);H=(y1-y0)*S
pj=lambda x,y:((x-x0)*kx*S,(y1-y)*S)
def simp(pts,e):
    if len(pts)<3:return pts
    (ax,ay),(bx,by)=pts[0],pts[-1];L=math.hypot(bx-ax,by-ay);m=i0=0
    for i in range(1,len(pts)-1):
        x,y=pts[i];d=abs((by-ay)*x-(bx-ax)*y+bx*ay-by*ax)/L if L else math.hypot(x-ax,y-ay)
        if d>m:m,i0=d,i
    return simp(pts[:i0+1],e)[:-1]+simp(pts[i0:],e) if m>e else [pts[0],pts[-1]]
sys.setrecursionlimit(9999)
B=[]
for f in bar:
    d=''
    for p in polys(f['geometry']):
        r=[pj(*c[:2]) for c in p[0]];h=len(r)//2;r=simp(r[:h+1],1.2)[:-1]+simp(r[h:],1.2)
        if len(r)>4:d+='M'+'L'.join('%.1f %.1f'%q for q in r)+'Z'
    B.append([f['properties']['nombre'],d])
R=[]
for f in load('red.geojson'):
    g=f['geometry'];ls=[g['coordinates']] if g['type']=='LineString' else g['coordinates']
    R.append([str(f['properties'].get('nombre')).split()[-1],''.join('M'+'L'.join('%.1f %.1f'%q for q in simp([pj(*c[:2]) for c in l],.8)) for l in ls)])
json.dump(dict(alto=round(H),x0=x0,y1=y1,kx=kx,S=S,barrios=B,subte=R),open(OUT+'/mapa.json','w'),ensure_ascii=False,separators=(',',':'))
for k,v in res.items(): print(k,v['barrio'],v['subte'],v['tren'],' '.join(v['colectivos']))
print(H,len(B),collections.Counter(r[0] for r in R))
