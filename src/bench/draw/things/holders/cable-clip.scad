// Cable clip
// also: cord clip, wire clip, cable holder for a wall, P-clip, wire holder
// A printed clip that screws to the wall. The cable snaps in past its two lips and stays put.
place("wall");
cable = 10;       // how thick the cable is
wall = 3;         // how thick the clip is
wide = 16;        // how wide each clip is
clips = 2;        // how many clips there are
apart = 75;       // how far apart the clips are
screw = 4.5;      // how big the screw holes are
r = cable/2; R = r + wall; tab = screw*2 + 11; yc = -R; zc = R + 45; top = zc + R + tab; half = 43; face = 214; long = (clips - 1)*apart; f = 22;
for (i = [0 : clips - 1]) translate([(i - (clips - 1)/2)*apart, 0, 0]) piece("clip", "printed plastic", "#e07a3f") difference() {
  intersection() {
    rotate([90, 0, 90]) linear_extrude(wide, center = true) {
      difference() { offset(-2) offset(2) { translate([yc, zc]) circle(r = R, $fn = 60); translate([-wall, zc - R*0.4]) square([wall, top - zc + R*0.4]); } translate([yc, zc]) { circle(r = r + 0.1, $fn = 60); polygon([[0, 0], [4*R*cos(face - half), 4*R*sin(face - half)], [6*R*cos(face), 6*R*sin(face)], [4*R*cos(face + half), 4*R*sin(face + half)]]); } }
      for (s = [-1, 1]) translate([yc + (r + wall/2 + 0.7)*cos(face + s*half), zc + (r + wall/2 + 0.7)*sin(face + s*half)]) circle(d = wall + 1.2, $fn = 24);
    }
    rotate([90, 0, 0]) linear_extrude(200, center = true) hull() { translate([0, top - wide/2]) circle(d = wide); translate([-wide/2, 0]) square([wide, 1]); }
  }
  translate([0, 0, zc + R + tab/2 - 1]) rotate([90, 0, 0]) { cylinder(d = screw, h = 40, center = true); translate([0, 0, wall - 1.8]) cylinder(d1 = screw, d2 = screw*2, h = 2); }
}
p = concat([[-long/2 - 55, yc, zc]], [for (a = [90 : -15 : 0]) [long/2 + 30 + f*cos(a), yc, zc - f + f*sin(a)]], [[long/2 + 30 + f, yc, 5]]);
piece("cable", "bought", "#2b2f33") for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = cable, $fn = 24); translate(p[i + 1]) sphere(d = cable, $fn = 24); }
