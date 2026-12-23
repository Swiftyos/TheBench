// Spring clip
// also: clothes peg, clothespin, clothes pin, bag clip, peg, clip, paper clip
// Two wooden arms with a steel spring between them. Squeeze the thin ends together and the jaws open.
place("desk");
long = 100;       // how long it is
wide = 18;        // how wide it is
thick = 11;       // how thick each arm is
wire = 2;         // how thick the spring wire is
coil = 13;        // how big the spring is
grip = 12;        // how far the jaws open, degrees
L = long/2; T = thick; xp = -L*0.06; xg = L*0.4; rc = coil/2 - wire/2; loops = max(3, floor(wide*0.72/wire)); cl = loops*wire*1.04; ys = wide/2 + wire/2 + 0.2;
module arm() rotate([90, 0, 0]) linear_extrude(wide, center = true) difference() {
  offset(1) offset(-1) polygon([[-L, 0], [L - 9, 0], [L, T*0.55], [L, T], [xp, T], [-L, T*0.42]]);
  translate([xp, T]) circle(d = coil + 0.6, $fn = 36); translate([L*0.64, T]) circle(d = T*0.62, $fn = 24); translate([xg - wire*0.6, -1]) square([wire*1.2, wire + 1.1]);
}
module rod(p) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = wire, $fn = 12); translate(p[i + 1]) sphere(d = wire, $fn = 12); }
piece("lower arm", "hardwood", "#d9a35f") arm();
opens([xp, 0, T], [0, 1, 0], by = -grip) piece("upper arm", "hardwood", "#3f8f9c") translate([0, 0, 2*T]) mirror([0, 0, 1]) arm();
piece("spring", "bought", "#c3cbd0") {
  translate([xp, 0, T]) rotate([90, 0, 0]) translate([0, 0, -cl/2]) linear_extrude(cl, twist = -360*loops, slices = loops*18) polygon([for (k = [0 : 15]) let (q = rc + wire/2*sin(k*22.5), a = 180*wire/(cl/loops)*cos(k*22.5)*0.96) [q*cos(a), q*sin(a)]]);
  rod([[xp + rc, cl/2, T], [xp + rc, ys, T], [xg, ys, 2*T - wire/2], [xg, -wide*0.3, 2*T - wire/2]]);
  rod([[xp + rc, -cl/2, T], [xp + rc, -ys, T], [xg, -ys, wire/2], [xg, wide*0.3, wire/2]]);
}
