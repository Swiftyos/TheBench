// Egg cup
// also: egg holder, boiled egg cup, turned egg cup
// A small turned cup on a foot that holds a boiled egg upright while you eat it.
place("desk");
height = 68;      // how high it is
cup = 52;         // how wide the cup is
foot = 46;        // how wide the foot is
stem = 15;        // how thick the stem is
egg = 44;         // how wide the egg is
wall = 4;         // how thick the wall is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = cup/2; F = foot/2; H = height; e = egg/2; low = H*0.5;
line = curve([[F, 0], [F, 5], [F*0.7, 10], [stem/2, H*0.24], [stem/2, H*0.34], [R*0.8, H*0.55], [R, H*0.8], [R*0.94, H]]);
out = concat([[0, 0]], line, [[0, H]]);
piece("egg cup", "hardwood", "#d8342c") difference() { rotate_extrude() polygon(out); translate([0, 0, low]) scale([1, 1, 1.3]) translate([0, 0, e]) sphere(r = e + 0.2); translate([0, 0, low + e*1.3]) cylinder(r1 = e + 0.2, r2 = R*0.94 - wall + 2, h = H - low - e*1.3 + 0.1); }
for (z = [0.05, 0.62, 0.72]) piece("painted ring", "paper", "#fff3d6") rotate_extrude() intersection() { difference() { offset(1) polygon(out); polygon(out); } translate([2, H*z]) square([99, 3.4]); }
piece("egg", "bought", "#f3dcc0") translate([0, 0, low]) rotate_extrude() polygon([for (a = [-90 : 10 : 90]) [e*cos(a)*(1 - 0.09*sin(a)), e*1.3 + e*(a > 0 ? 1.42 : 1.3)*sin(a)]]);
