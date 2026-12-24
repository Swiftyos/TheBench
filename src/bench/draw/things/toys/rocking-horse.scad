// Rocking horse
// also: wooden rocking horse, nursery horse, ride-on horse, rocking pony
// A wooden horse on two curved rockers. A child sits in the saddle, holds the handle and rocks to and fro.
place("floor");
seat = 440;       // how high the saddle is
body = 430;       // how long the body is
wide = 150;       // how wide the body is
rocker = 900;     // how long the rockers are
head = 250;       // how high the head stands above the back
leg = 27;         // how thick the legs are
board = 24;       // how thick the rockers are
handle = 25;      // how thick the handle is
holds(30, "a child", "saddle");
R = rocker*1.15; A = asin(rocker/2/R); zc = seat - 81; w = wide/2; xr = w + leg + board/2; B = body/2; red = "#cf3b34"; cream = "#f6e3bd"; brown = "#6b3f23"; gold = "#e0a93a";
module flat(t, x = 0) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module blob(p, r, q, k) hull() { translate(p) circle(r = r); translate(q) circle(r = k); }
function mid(y) = R - sqrt(pow(R - 31, 2) - y*y) - 3;
/* Each rocker is part of a big ring. It's flat for a hand's width underneath, so the horse stands still when nobody rocks it. */
curve = concat([for (i = [0 : 20]) let(a = -A + i*A/10) [R*sin(a), R - R*cos(a) - 3]], [for (i = [20 : -1 : 0]) let(a = -A + i*A/10) [(R - 62)*sin(a), R - (R - 62)*cos(a) - 3]]);
yb = rocker*0.4; for (s = [-1, 1]) piece("rocker", "plywood", red) { flat(board, s*xr) { polygon(curve); fillet(24); cut() translate([-300, -50]) square([600, 50]); } fillet(4, "left outline, right outline"); hole(handle, [[-yb, mid(yb)], [yb, mid(yb)]], from = "left"); }
for (k = [-1, 1]) piece("cross bar", "wood", gold) translate([0, k*yb, mid(yb)]) rotate([0, 90, 0]) cylinder(d = handle, h = 2*xr + board, center = true);
yt = B*0.6; yl = B + 12; foot = [-(yt + yl)/2, (zc + mid(yl))/2];
for (s = [-1, 1], k = [-1, 1]) piece("leg", "hardwood", cream) { flat(leg, s*(w + leg/2)) blob([k*yt, zc], 46, [k*yl, mid(yl)], 28); fillet(5, s < 0 ? "left outline" : "right outline"); if (k < 0) hole(handle, foot, from = "left"); }
piece("foot rest", "wood", gold) translate([0, foot[0], foot[1]]) rotate([0, 90, 0]) cylinder(d = handle, h = 2*(w + leg) + 130, center = true);
module barrel(o) rotate([90, 0, 0]) translate([0, zc, 0]) linear_extrude(body, center = true) { square([wide + 2*o, 156 + 2*o], center = true); fillet(48 + o); }
p0 = [-B + 52, zc + 34]; p1 = [-B - 72, seat + head*0.62]; p2 = [-B - 196, seat + head*0.26]; e = (p1 - p0)/norm(p1 - p0); f = [e[1], -e[0]];
module neck() { blob(p0, 68, p1, 46); blob(p1, 48, p2, 30); }
piece("body", "wood", cream) { barrel(0); fillet(26, "front, back"); cut() flat(44) neck(); }
piece("head and neck", "hardwood", cream) { flat(44) neck(); fillet(8, "left outline, right outline"); hole(handle, p0 + (p1 - p0)*0.72, from = "left"); }
piece("handle", "wood", gold) translate([0, (p0 + (p1 - p0)*0.72)[0], (p0 + (p1 - p0)*0.72)[1]]) rotate([0, 90, 0]) { cylinder(d = handle, h = 300, center = true); fillet(5); }
piece("saddle", "leather", red) difference() { intersection() { barrel(3); translate([0, 22, zc + 48]) cube([400, body*0.36, 112], center = true); } barrel(0); }
for (s = [-1, 1]) { piece("ear", "leather", brown) flat(3, s*23.5) { polygon([p1 + [4, 24], p1 + [34, 34], p1 + [30, 92]]); fillet(5); }
  piece("eye", "wood", "#1d1a18") translate([s*22, p1[0] - 34, p1[1] + 6]) rotate([0, s*90, 0]) { cylinder(d = 20, h = 5); fillet(2, "top"); } }
for (t = [0.36, 0.78]) piece("bridle strap", "leather", red) difference() { intersection() { flat(50) blob(p1, 51, p2, 33); translate([0, p1[0] + (p2 - p1)[0]*t, p1[1] + (p2 - p1)[1]*t]) rotate([atan2((p2 - p1)[1], (p2 - p1)[0]) + 90, 0, 0]) cube([99, 200, 17], center = true); } flat(44) neck(); }
for (i = [0 : 7]) let(t = 0.2 + i*0.125, c = p0 + (p1 - p0)*t + f*(66 - 22*t)) piece("mane tuft", "yarn", brown) difference() { hull() { translate([0, c[0] - 4, c[1]]) sphere(d = 50); translate([0, c[0] + 30, c[1] - 22]) sphere(d = 30); } flat(44) neck(); barrel(0); }
tail = [[B - 4, zc + 46, 17], [B + 46, zc + 34, 25], [B + 74, zc - 50, 27], [B + 62, zc - 140, 20], [B + 78, zc - 200, 5]];
piece("tail", "yarn", brown) difference() { for (i = [0 : 3]) hull() for (q = [tail[i], tail[i + 1]]) translate([0, q[0], q[1]]) sphere(r = q[2]); barrel(0); }
