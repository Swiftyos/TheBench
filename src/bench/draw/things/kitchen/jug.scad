// Jug
// also: pitcher, water jug, milk jug, ewer
// A tall clay pot for pouring, with a pinched lip at the front and a big handle behind it.
place("desk");
height = 230;     // how high it is
belly = 150;      // how wide the belly is
mouth = 104;      // how wide the mouth is
lip = 30;         // how far the lip sticks out
wall = 6;         // how thick the clay is
handle = 17;      // how thick the handle is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = belly/2; m = mouth/2; H = height;
line = curve([[R*0.72, 0], [R*0.76, 6], [R*0.97, H*0.24], [R, H*0.4], [R*0.86, H*0.6], [m*0.88, H*0.78], [m*0.92, H*0.9], [m, H]]);   // the outside from the foot up
module side(up) polygon(concat([[-40, 0]], line, [[m, H + up], [-40, H + up]]));
module pinch(o, up) hull() { translate([0, 0, H*0.8]) cylinder(r = m*0.8 - o, h = 1); translate([0, 0, H - 1]) cylinder(r = m - 4 - o, h = 1 + up); translate([-m - lip + 8, 0, H - 5]) cylinder(r = 9 - o, h = 5 + up); }
ear = curve([[m*0.8, 0, H*0.88], [m + 34, 0, H*0.93], [R + 50, 0, H*0.72], [R + 40, 0, H*0.46], [R*0.86, 0, H*0.3]], 6);
piece("jug", "clay", "#e0a93b") difference() { union() { rotate_extrude() side(0); pinch(0, 0); } rotate_extrude() offset(-wall) side(wall + 1); pinch(5, 2); }
piece("handle", "clay", "#e0a93b") difference() { for (i = [0 : len(ear) - 2]) hull() { translate(ear[i]) scale([0.8, 1.35, 0.8]) sphere(d = handle); translate(ear[i + 1]) scale([0.8, 1.35, 0.8]) sphere(d = handle); } rotate_extrude() side(0); }
