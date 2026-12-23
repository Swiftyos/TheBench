// Draught excluder
// also: draft excluder, door snake, draft stopper, sausage dog door stop, door draught stopper
// A long heavy cloth sausage dog that lies along the bottom of a door and keeps the cold out.
place("floor");
long = 880;       // how long the dog is
fat = 105;        // how fat the body is
stripes = 7;      // how many stripes there are on the body
ear = 88;         // how long the ears are
leg = 48;         // how long the legs are
tail = 105;       // how long the tail is
cloth = 3;        // how thick the cloth is
r = fat/2; body = long - fat*1.75; y0 = -body/2; w = body/stripes; brown = "#a5673a"; dark = "#6b3d1e"; colours = ["#d1495b", "#f3e6cc", "#2f7f86", "#f3e6cc"]; hz = r*1.5;
/* The dog lies along y. Its head is at the front, and turns up a little. */
module tube(a, b, o) translate([0, a, r]) rotate([-90, 0, 0]) cylinder(r = r + o, h = b - a);
module skull(o) { hull() { translate([0, y0 - r*0.35, hz]) sphere(r = r*1.02 + o); translate([0, y0 - r*0.9, hz]) sphere(r = r*0.86 + o); } hull() { translate([0, y0 - r*0.9, hz]) sphere(r = r*0.6 + o); translate([0, y0 - r*2.3, hz - r*0.34]) sphere(r = r*0.36 + o); } }
module rump(o) translate([0, y0 + body, r]) sphere(r = r + o);
/* It sags a little, so it's flat where it lies on the floor. */
module below(z) translate([-300, -long, z - 293]) cube([600, 2*long, 300]);
module inside() difference() { union() { tube(y0, y0 + body, -cloth); skull(-cloth); rump(-cloth); } below(cloth); }
translate([0, 0, -7]) {
piece("filling", "sand", "#e6d7b8") inside();
for (i = [0 : stripes - 1]) piece("stripe", "canvas", colours[i%4]) difference() { tube(y0 + i*w, y0 + (i + 1)*w, 0); inside(); skull(0); below(0); }
piece("head", "canvas", brown) difference() { union() { skull(0); intersection() { translate([0, y0, r]) sphere(r = r); translate([-r, y0 - 2*r, 0]) cube([2*r, 2*r, 2*r]); } } inside(); below(0); }
piece("rump", "canvas", brown) difference() { rump(0); inside(); tube(y0, y0 + body, 0); below(0); }
piece("nose", "felt", "#2b2622") translate([0, y0 - r*2.64, hz - r*0.3]) sphere(d = r*0.42);
for (s = [-1, 1]) {
  piece("ear", "felt", dark) difference() { translate([s*r*0.94, y0 - r*0.4, hz + r*0.3]) rotate([0, s*-7, 0]) rotate([90, 0, 90]) linear_extrude(4, center = true) hull() { circle(r = r*0.28); translate([6, -ear + r*0.5]) circle(r = r*0.44); } skull(0); tube(y0, y0 + body, 0); }
  piece("eye", "bought", "#1c1d1f") translate([s*r*0.44, y0 - r*1.56, hz + r*0.5]) sphere(d = r*0.24);
  for (y = [y0 + leg*1.1, y0 + body - leg*0.9]) piece("leg", "canvas", dark) difference() { hull() { translate([s*r*0.8, y, leg*0.4 + 7]) sphere(d = leg*0.76); translate([s*(r + leg*0.42), y - leg*0.4, leg*0.34 + 6]) sphere(d = leg*0.68); } tube(y0 - 99, y0 + body + 99, 0); below(0); }
}
piece("tail", "canvas", brown) difference() { hull() { translate([0, y0 + body + r*0.8, r*1.4]) sphere(d = 26); translate([0, y0 + body + r*0.8 + tail*0.7, r*1.4 + tail*0.5]) sphere(d = 13); } rump(0); }
piece("collar", "leather", "#ffcf3f") difference() { translate([0, y0 + 1, r]) rotate([-90, 0, 0]) cylinder(r = r + 3, h = 16); tube(y0 - 99, y0 + body, 0); skull(0); below(0); }
}
