// Mermaid tail
// also: mermaid costume, mermaid skirt, fish tail costume, siren costume
// A long tight skirt covered in rows of cloth scales. It opens out at the feet into a wide fin, stiffened with foam.
place("body");
high = 900;       // how high it is, from the floor to the waist
waist = 640;      // how far it is round the waist
rows = 9;         // how many rows of scales there are
scales = 14;      // how many scales go round
fin = 700;        // how wide the fin is
shells = 5;       // how many shells there are on the belt
cloth = 3;        // how thick the cloth is
w = waist/6.283; k = high/900; n = scales*6; f = fin/700; z0 = 150*k; colours = ["#1fa3a3", "#37c5b0", "#5b8fd9"];
/* How far it reaches sideways and front to back at each height. */
wide = [[0, w*0.8], [z0, w*0.74], [260*k, w*0.86], [450*k, w*1.16], [740*k, w*1.52], [high, w*1.1]]; deep = [[0, w*0.7], [z0, w*0.68], [260*k, w*0.8], [450*k, w*1.02], [740*k, w*1.2], [high, w*0.86]];
step = (high - z0)/rows; dip = step*0.62;
function edge(i, a) = i >= rows ? high : z0 + i*step + (i == 0 ? 0 : dip*(0.5 - abs(cos(a*scales/2 + (i%2)*90))));
function ring(i, o) = [for (j = [0 : n - 1]) let(a = j*360/n, z = edge(i, a)) [(lookup(z, wide) + o)*cos(a), (lookup(z, deep) + o)*sin(a), z]];
low = [for (i = [0 : rows]) ring(i, 3)]; mid = [for (i = [0 : rows]) ring(i, 0)]; in = [for (i = [0 : rows]) ring(i, -cloth)];
faces = [for (j = [0 : 3], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%4)*n, b = (i + 1)%n) [p + i, s + i, s + b, p + b]];
/* Each row stands out a little over the one below it. */
for (i = [0 : rows - 1]) piece("row of scales", "felt", colours[i%3]) polyhedron(concat(low[i], mid[i + 1], in[i + 1], in[i]), faces);
module half(s) polygon([[0, z0 + 40*k], [s*w*0.7, z0 + 40*k], [s*130*f, 158*k], [s*230*f, 118*k], [s*312*f, 58*k], [s*350*f, 0], [s*270*f, 14*k], [s*180*f, 22*k], [s*90*f, 42*k], [0, 74*k]]);
module legs(z) hull() for (z = [30*k, z0 + 60*k]) translate([0, 0, z]) scale([1, 0.93, 1]) cylinder(r = lookup(z0, wide) + 2, h = 1);
module front(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
for (s = [-1, 1]) piece("fin", "foam", "#1f8a9c") difference() { front(5, 10) half(s); translate([0, 0, z0]) linear_extrude(200) circle(r = w*0.74 + 5); }
for (s = [-1, 1], i = [0 : 4]) let(e = [[330, 8], [262, 26], [196, 32], [128, 44], [62, 62]][i]) piece("fin ray", "felt", "#8fe3d4") front(-5, 2) hull() { translate([s*(w*0.62 - i*w*0.13), z0 - 4]) circle(r = 4); translate([s*(e[0] - 14)*f, (e[1] + 14)*k]) circle(r = 4); }
piece("belt", "ribbon", "#f7c548") translate([0, 0, high]) linear_extrude(38) difference() { scale([1, (w*0.86 + 3)/(w*1.1 + 3)]) circle(r = w*1.1 + 3); scale([1, (w*0.86 - 1)/(w*1.1 - 1)]) circle(r = w*1.1 - 1); }
for (i = [0 : shells - 1]) let(a = -90 + (i - (shells - 1)/2)*130/shells, r = 30) piece("shell", "felt", i%2 ? "#ffd9c7" : "#ff8f7a") difference() { translate([w*1.1*cos(a), w*0.86*sin(a), high + 14]) rotate([90, 0, atan2(sin(a)*1.1, cos(a)*0.86) + 90]) linear_extrude(8) for (q = [-60 : 24 : 60]) hull() { translate([0, -12]) circle(r = 4); rotate(q) translate([0, r*0.7]) circle(r = r*0.24); } translate([0, 0, high - 60]) linear_extrude(200) scale([1, (w*0.86 + 3)/(w*1.1 + 3)]) circle(r = w*1.1 + 3); }
