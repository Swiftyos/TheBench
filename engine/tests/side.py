# Curved shapes with one right answer, in CalculiX with 20-corner bricks, twice as fine each time. Needs `ccx` on the path. Run it in an empty folder that has a folder called w in it. The hole is a quarter of the plate, so double how far that one moves.
import subprocess,math,sys
from concurrent.futures import ThreadPoolExecutor
def solve(name,blocks,T,nz,E,nu,fix,load,F):
    """blocks: functions (u,v)->(x,y) with nu,nv; extruded to depth T. fix/load pick nodes. F on the loaded face, shared by area."""
    N={};co=[];el=[]
    def nd(p):
        k=tuple(round(c,5) for c in p)
        if k not in N:N[k]=len(co)+1;co.append(p)
        return N[k]
    faces=[]
    for f,a,b in blocks:
        for i in range(a):
            for j in range(b):
                for k in range(nz):
                    P=lambda di,dj,dk:(*f((i+di)/a,(j+dj)/b),(k+dk)/nz*T)
                    c=[(0,0,0),(1,0,0),(1,1,0),(0,1,0),(0,0,1),(1,0,1),(1,1,1),(0,1,1)]
                    x=lambda q:P(*q);p=[x(q) for q in c]
                    ax=(p[1][0]-p[0][0])*(p[3][1]-p[0][1])-(p[1][1]-p[0][1])*(p[3][0]-p[0][0])
                    if ax<0:c=[c[t] for t in(0,3,2,1,4,7,6,5)]
                    m=lambda s,t:tuple((u+v)/2 for u,v in zip(c[s],c[t]))
                    e=[nd(x(q)) for q in c+[m(0,1),m(1,2),m(2,3),m(3,0),m(4,5),m(5,6),m(6,7),m(7,4),m(0,4),m(1,5),m(2,6),m(3,7)]]
                    el.append(e)
                    for n,s in enumerate([(0,1,2,3,8,9,10,11),(4,5,6,7,12,13,14,15),(0,1,5,4,8,17,12,16),(1,2,6,5,9,18,13,17),(2,3,7,6,10,19,14,18),(3,0,4,7,11,16,15,19)]):
                        if all(load(co[e[q]-1]) for q in s):faces.append([e[q] for q in s])
    w={}
    for f in faces: # an even push on 8-corner faces: -1/12 at corners, 1/3 on the edges
        a=math.dist(co[f[0]-1],co[f[1]-1])*math.dist(co[f[1]-1],co[f[2]-1])
        for q,n in enumerate(f):w[n]=w.get(n,0)+a*(-1/12 if q<4 else 1/3)
    tot=sum(w.values());g=open(f'w/{name}.inp','w').write
    g('*NODE,NSET=ALL\n'+''.join('%d,%.8g,%.8g,%.8g\n'%(i+1,*p) for i,p in enumerate(co))+'*ELEMENT,TYPE=C3D20,ELSET=E\n')
    for i,e in enumerate(el):g('%d,'%(i+1)+','.join(map(str,e[:12]))+',\n'+','.join(map(str,e[12:]))+'\n')
    g(f'*MATERIAL,NAME=M\n*ELASTIC\n{E},{nu}\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*BOUNDARY\n')
    for i,p in enumerate(co):
        for d in fix(p):g(f'{i+1},{d},{d}\n')
    g('*STEP\n*STATIC\n*CLOAD\n'+''.join('%d,%d,%.9g\n'%(n,d+1,F[d]*v/tot) for n,v in w.items() for d in range(3) if F[d])+'*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n');g.__self__.close()
    r=subprocess.run(['ccx',f'w/{name}'],capture_output=True,text=True)
    what=None;far=0;top=(0,None)
    for l in open(f'w/{name}.frd'):
        if l.startswith(' -3'):what=None
        elif l.startswith(' -4'):what=l.split()[1] if l.split()[1] in('DISP','STRESS') else None
        elif l.startswith(' -1') and what:
            v=[float(l[13+12*i:25+12*i]) for i in range(3 if what=='DISP' else 6)];n=int(l[3:13])
            if what=='DISP':far=max(far,math.sqrt(sum(x*x for x in v)))
            else:
                a,b,c,d,e,f=v;s=math.sqrt(.5*((a-b)**2+(b-c)**2+(c-a)**2)+3*(d*d+e*e+f*f));top=max(top,(s,co[n-1]))
    return f'{name}: {len(el)} bricks, moves {far:.5f} mm, highest stress {top[0]:.3f} MPa at '+str([round(c,2) for c in top[1]])
E,nu=2000,.35
def hole(n):  # plate 60x20x4, hole 8 across, pulled 800 N: a quarter, 400 N... half thickness kept whole
    r=4.;W=10.;L=30.;g=lambda v:v**1.6
    def ring(side):
        def f(u,v):
            a=(u*45+(0 if side==0 else 45))*math.pi/180;p=(r*math.cos(a),r*math.sin(a))
            q=(W,W*u) if side==0 else (W*(1-u),W)
            return tuple(s+(t-s)*g(v) for s,t in zip(p,q))
        return f
    fix=lambda p:([1] if abs(p[0])<1e-6 else [])+([2] if abs(p[1])<1e-6 else [])+([3] if abs(p[2])<1e-6 and abs(p[0])<1e-6 else [])
    return solve(f'hole{n}',[(ring(0),2*n,3*n),(ring(1),2*n,3*n),(lambda u,v:(W+(L-W)*u,W*v),3*n,2*n)],4.,n,E,nu,fix,lambda p:abs(p[0]-L)<1e-6,(400,0,0))
def ell(n,r=3.):  # arms 40 long and 8 thick, 10 deep, held at the top, pushed down with 20 N at the end
    t=8.;L=40.;c=t+r;g=lambda v:v**1.5
    def corner(u,v):
        a=u*math.pi/2;p=(c-r*math.sin(a),c-r*math.cos(a));q=(c-2*c*u,0) if u<=.5 else (0,2*c*u-c)
        return tuple(s+(w-s)*g(v) for s,w in zip(p,q))
    return solve(f'ell{n}',[(corner,4*n,2*n),(lambda u,v:(L+(c-L)*u,t*(1-g(v))),4*n,2*n),(lambda u,v:(t*(1-g(v)),c+(L-c)*u),4*n,2*n)],10.,2*n,E,nu,lambda p:[1,2,3] if abs(p[1]-L)<1e-6 else [],lambda p:abs(p[0]-L)<1e-6,(0,-20,0))
with ThreadPoolExecutor(3) as x:
    for s in x.map(lambda j:j[0](j[1]),[(hole,2),(hole,4),(ell,2),(ell,4)]):print(s,flush=True)
