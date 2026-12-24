// Phone stand
// also: phone holder, mobile phone stand, cell phone stand, phone dock, desk phone holder
// One printed piece. The phone leans back on it, and the charging cable comes up through a gap in the ledge.
place("desk");
width = 72;       // how wide it is
lean = 20;        // how far the phone leans back, degrees
tall = 96;        // how tall the back rest is
ledge = 17;       // how deep the ledge is
wall = 5;         // how thick it is
cable = 16;       // how wide the cable gap is
holds(0.5, "a phone", "stand");
w = wall; u = [sin(lean), cos(lean)]; v = [cos(lean), -sin(lean)]; p0 = [-22, 22]; p1 = p0 + tall*u; p2 = p0 - (ledge + w)*v; p3 = p2 + 15*u; foot = p1[0] + 34; pt = 12; ph = 152; pw = 74;
module line(l) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) circle(d = w); translate(l[i + 1]) circle(d = w); }
piece("stand", "printed plastic", "#e07a3f") difference() {
  rotate([90, 0, 90]) linear_extrude(width, center = true) offset(-3) offset(3) line([p3, p2, p0, p1, [foot, w/2], [p2[0] + 2, w/2], p2]);
  translate([-cable/2, p2[0] - 30, -1]) cube([cable, 30 + ledge + w + 6, p0[1] + 34]);
  translate([0, foot - 6, tall*0.36]) rotate([90, 0, 0]) cylinder(d = 26, h = 60, center = true);
}
translate([0, p0[0], p0[1]]) rotate([-lean, 0, 0]) translate([0, -w/2 - 4.1, w/2]) {
  piece("loose phone", "bought", "#26292d") translate([0, 0, ph/2]) rotate([90, 0, 0]) linear_extrude(8, center = true) offset(9) square([pw - 18, ph - 18], center = true);
  piece("picture on the screen", "bought", "#4fb3d9") translate([0, -4.4, ph/2]) rotate([90, 0, 0]) linear_extrude(0.8, center = true) offset(6) square([pw - 18, ph - 18], center = true);
}
