// Piggy bank
// also: money box, savings pig, coin bank, papier-mache pig, clay pig
// A hollow clay pig with a slot in its back for coins. Pull the cork out of its belly to get them back.
place("desk");
length = 170;     // how long the body is
round_ = 128;     // how wide the pig is
wall = 5;         // how thick the clay is
legs = 30;        // how long the legs are
slot = 36;        // how long the slot is
a = length/2; r = round_/2; z = legs + r*0.9; pink = "#f59ab0"; dark = "#e06c8b"; nose = -a - 14;
module body(o) scale([(a - o)/10, (r - o)/10, (r*0.94 - o)/10]) sphere(r = 10);
piece("pig", "clay", pink) translate([0, 0, z]) difference() {
  union() {
    body(0);
    hull() { translate([-a*0.72, 0, r*0.1]) rotate([0, 90, 0]) cylinder(r = r*0.5, h = 1); translate([nose, 0, r*0.02]) rotate([0, 90, 0]) cylinder(r = r*0.33, h = 6); }
    for (x = [-0.5, 0.5], y = [-1, 1]) translate([x*a, y*r*0.5, -z]) cylinder(d1 = r*0.44, d2 = r*0.6, h = legs + r*0.45);
    for (y = [-1, 1]) translate([-a*0.56, y*r*0.48, r*0.62]) rotate([y*-18, -14, y*14]) hull() { translate([0, -r*0.2, 0]) cube([7, r*0.4, 1]); translate([-14, y*4, r*0.52]) sphere(d = 7); }
    for (i = [0 : 11]) hull() for (j = [i, i + 1]) translate([a - 2 + j*1.9, 9*sin(j*50), r*0.15 + 9*cos(j*50)]) sphere(d = 7 - j*0.25);
  }
  body(wall); translate([-slot/2, -2.5, 0]) cube([slot, 5, 2*r]); translate([0, 0, -2*r]) cylinder(d = 32, h = 2*r);
  for (y = [-1, 1]) translate([nose - 1, y*r*0.13, r*0.04]) rotate([0, 90, 0]) scale([1.5, 1, 1]) cylinder(d = 7, h = 6);
}
piece("cork stopper", "bought", "#c79258") translate([0, 0, z - r*0.94 - 7]) cylinder(d1 = 35, d2 = 30, h = 19);
for (y = [-1, 1]) piece("eye", "clay", "#1f2126") translate([-a*0.86, y*r*0.34, z + r*0.42]) sphere(d = 10);
module flower(b, e, s) translate([0, 0, z]) rotate([0, 0, b]) rotate([0, -e, 0]) translate([1/norm([cos(e)*cos(b)/a, cos(e)*sin(b)/r, sin(e)/(r*0.94)]), 0, 0]) rotate([0, 90 - 0, 0]) { for (i = [0 : 4]) piece("painted petal", "clay", "#ffffff") rotate(i*72) translate([s*0.62, 0, -2.5]) cylinder(d = s*0.76, h = 5); piece("flower middle", "clay", "#ffcf33") translate([0, 0, -2.5]) cylinder(d = s*0.56, h = 6.4); }
for (y = [-1, 1]) { flower(y*70, 12, 22); flower(y*118, 30, 18); }
