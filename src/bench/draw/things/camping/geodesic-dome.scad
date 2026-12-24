// Geodesic dome
// also: dome, garden dome, climbing dome, dome tent frame, dome greenhouse frame
// Sixty-five tubes in only two lengths meet at hubs and make half a ball out of triangles. It's light and very strong. Cover it or leave it open.
place("outside");
across = 3600;    // how wide it is
tube = 25;        // how thick the tubes are
hub = 74;         // how big the hubs are
wall = 1.5;       // how thick the wall of the tubes is
R = across/2; q = 1/sqrt(5); c = "#c9ced3";
function unit(v) = v/norm(v);
function ring(i) = [2*q*cos(72*i), 2*q*sin(72*i), q];                 // the five points under the top
function lowring(i) = [2*q*cos(72*i + 36), 2*q*sin(72*i + 36), -q];
function m1(i) = unit([0, 0, 1] + ring(i));
function m2(i) = unit(ring(i) + ring(i + 1));
function e1(i) = unit(ring(i) + lowring(i));                          // on the ground, two for every side
function e2(i) = unit(ring(i + 1) + lowring(i));
lift = hub*0.42;
module strut(a, b, long) { p = R*a; v = R*(b - a); l = norm(v); translate([0, 0, lift]) translate(p) rotate([0, acos(v[2]/l), atan2(v[1], v[0])]) translate([0, 0, hub*0.16]) piece(long ? "long tube" : "short tube", "aluminium", long ? c : "#e4783c") difference() { cylinder(d = tube, h = l - hub*0.32, $fn = 8); translate([0, 0, -1]) cylinder(d = tube - 2*wall, h = l, $fn = 8); } }
module node(p) piece("hub", "printed plastic", "#2f7d8a") translate([0, 0, lift]) translate(R*p) rotate([0, acos(p[2]), atan2(p[1], p[0])]) cylinder(d = hub, h = hub*0.55, center = true, $fn = 10);
node([0, 0, 1]);
for (i = [0 : 4]) {
  node(m1(i)); node(ring(i)); node(m2(i)); node(e1(i)); node(e2(i));
  strut([0, 0, 1], m1(i), false); strut(m1(i), ring(i), false); strut(m1(i), m1(i + 1), true);
  strut(m1(i), m2(i), true); strut(m1(i + 1), m2(i), true);
  strut(ring(i), m2(i), false); strut(ring(i + 1), m2(i), false);
  strut(m2(i), e1(i), true); strut(m2(i), e2(i), true); strut(e1(i), e2(i), true); strut(e2(i), e1(i + 1), true);
  strut(ring(i), e1(i), false); strut(ring(i + 1), e2(i), false);
}
