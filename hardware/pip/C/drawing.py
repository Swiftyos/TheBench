import cairosvg
s=['<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210" font-family="monospace" fill="#151515">']
def label(x,y,t,size=3):s.append(f'<text x="{x}" y="{y}" font-size="{size}">{t}</text>')
def rect(x,y,w,h,r=0,c='none'):s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" stroke="black" stroke-width=".36"/>')
def line(x,y,u,v):s.append(f'<path d="M{x} {y}L{u} {v}" stroke="black" stroke-width=".28"/>')
rect(5,5,287,200);label(10,15,'PIP / C     01     FIT REVIEW ONLY',6);label(175,14,'mm   |   1:2 at A4   |   NOT FOR FABRICATION',3.7);line(5,20,292,20)
label(12,29,'02  UPRIGHT / FRONT');label(106,29,'01  BASE / PLAN');label(208,29,'03  FACE / FRONT')
rect(22,40,60,70,3);rect(47.5,58.75,12.5,6.5,0,'#eee');line(52,38,52,68);line(42,62,85,62)
line(22,36,82,36);line(22,34,22,38);line(82,34,82,38);label(49,35,'120');line(18,40,18,110);line(16,40,20,40);line(16,110,20,110);label(10,76,'140');line(87,40,87,62);line(85,40,89,40);line(85,62,89,62);label(89,51,'44');label(22,116,'R6  /  4 thick  /  axis X60')
rect(107,40,66,42,5);rect(109.75,59.85,60.5,2.3,0,'#eee');label(136,37,'132');label(176,62,'84');label(107,89,'R10 / 9 thick / centred slot');label(107,95,'121 x 4.6 x 4 deep from top');label(107,101,'Datum: centre of base on desk')
rect(215,40,45,27.5,4.5,'#ceff35');
for x in [224,247]:rect(x,46.5,4,8.5,1.95,'black')
s.append('<path d="M232.25 60 Q237.5 64 242.75 60" stroke="black" stroke-width="1.25" fill="none"/>');label(235,37,'90');label(264,55,'55');label(208,76,'R9 / 2 thick / pivot at centre');label(208,82,'Cutouts controlled by P03.step');label(208,88,'Film on rear / check adhesion')
line(5,121,292,121);label(12,129,'JOINT STACK / SIDE / EXPLODED / NOT TO SCALE');
for x,w,h,t in [(16,4,32,'03'),(43,6,10,'horn'),(72,6,38,'02'),(100,26,14,'M1')]:
 rect(x,152-h/2,w,h,0,'#eee');label(x,178,t)
line(10,152,134,152);label(14,185,'Front at left. Rear cable exits to bench.');label(148,130,'HOLD POINTS / nominal model only',4)
for i,t in enumerate(['02 aperture: 25 x 13 thru; left edge 51 from left.', 'Axis 44 below top. Confirm actual spline offset.', '01 slot nominal width clearance 0.6 total.', '03 rear plane 10 ahead of plate front at neutral.', 'Clockwise positive from front. Check +/-15 deg.', 'Top margin 5.79 before error. No hard stops.', 'Confirm tabs, guard, fixation and tolerances.', 'PLA concept; check fit with calipers and coupon.']):label(148,138+i*6,t,3.25)
line(5,190,292,190);label(12,199,'PIP-C  /  D-P01 + D-P02 + D-P03  /  NOMINAL REFERENCE ONLY  /  NOT APPROVED',4)
s.append('</svg>');svg=''.join(s);open('drawing.svg','w').write(svg);cairosvg.svg2pdf(bytestring=svg.encode(),write_to='drawings.pdf')
