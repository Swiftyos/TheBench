"""Pip C. Run with FreeCAD Python from this folder. All dimensions mm."""
import FreeCAD as App, Part, csv, math
from pathlib import Path
V=App.Vector
out=Path('cad');out.mkdir(exist_ok=True)
doc=App.newDocument('PipC')
pivot=101
axis=V(0,0,pivot); y=V(0,1,0)
def box(w,d,h,x,b,z):return Part.makeBox(w,d,h,V(x,b,z))
def rounded(w,d,h,x,b,z,r,vertical=False):
    s=box(w,d,h,x,b,z)
    return s.makeFillet(r,[e for e in s.Edges if abs(e.tangentAt(0).dot(V(0,0,1) if vertical else y))>.99])
# Base and tongue are bonded; base front is at -42.
base=rounded(132,84,9,-66,-42,0,10,True).cut(box(121,4.6,5,-60.5,-2.3,5))
back=rounded(120,4,140,-60,-2,5,6).cut(box(25,8,13,-9,-4,pivot-6.5))
# Pilot marks on servo tabs transferred from the actual servo, not guessed here.
face=rounded(90,2,55,-45,-14,pivot-27.5,9)
for x in [-23,23]:face=face.cut(rounded(8,4,17,x-4,-15,pivot-5,3.9))
# Smiling arc through the plate
arc=Part.makeCylinder(19,5,V(0,-15,pivot+2),y).cut(Part.makeCylinder(16.5,5,V(0,-15,pivot+2),y)).common(box(21,5,10,-10.5,-15,pivot-19))
face=face.cut(arc)
# Simplified interface envelopes only; no spline, holes, wires or screws.
servo=box(23,23,11,-8,-2,pivot-5.5).fuse(Part.makeCylinder(3,7,V(0,-9,pivot),y))
horn=box(28,2,6,-14,-11,pivot-3)
parts={'P01':base,'P02':back,'P03':face,'REF_servo':servo,'REF_horn':horn}
with open('dimensions.csv','w') as f:
    w=csv.writer(f);w.writerow(['id','X_mm','Y_mm','Z_mm','volume_mm3','step_reopen'])
    for key,s in parts.items():
        assert s.isValid() and len(s.Solids)==1,key
        o=doc.addObject('Part::Feature',key);o.Shape=s
        s.exportStep(str(out/(key+'.step')));s.exportStl(str(out/(key+'-mounted.stl')))
        t=Part.read(str(out/(key+'.step'))); assert t.isValid() and abs(t.Volume-s.Volume)<.01
        dims=lambda p:[getattr(p.BoundBox,a+'Length') for a in 'XYZ']
        assert all(abs(a-b)<.001 for a,b in zip(dims(s),dims(t)))
        w.writerow([key,*map(lambda v:round(v,3),dims(t)),round(t.Volume,2),'PASS'])
        if not key.startswith('REF'):
            flat=s.copy()
            if key!='P01':flat.rotate(V(),V(1,0,0),90)
            b=flat.BoundBox;flat.translate(V(-b.XMin,-b.YMin,-b.ZMin));flat.exportStl(str(out/(key+'-flat.stl')))
doc.recompute();doc.saveAs(str((out/'Pip.FCStd').resolve()))
compound=Part.makeCompound(list(parts.values()));compound.exportStep(str(out/'Pip.step'))
assert len(Part.read(str(out/'Pip.step')).Solids)==5
for i,a in enumerate(parts.values()):
    for b in list(parts.values())[i+1:]:assert a.common(b).Volume<1e-6
with open('sweep.csv','w') as f:
    w=csv.writer(f);w.writerow(['degrees','top_mm','side_mm','plate_gap_mm','adverse_top_mm'])
    for i in range(-60,61):
        angle=i/4; a=abs(math.radians(angle));c=math.cos(a);sn=math.sin(a)
        # Bounding rectangle is conservative for the filleted face.
        top=145-pivot-45*sn-27.5*c; side=60-45*c-27.5*sn
        assert min(top,side)>0 and top-2>=3
        w.writerow([angle,round(top,4),round(side,4),10,round(top-2,4)])
        if i%20==0:
            t=face.copy();t.rotate(axis,y,angle);assert t.common(back).Volume<1e-6
print('PASS FreeCAD',App.Version()[:3],': 5 STEP solids, pairwise nominal intersections, 121 envelope samples and 7 face poses')
