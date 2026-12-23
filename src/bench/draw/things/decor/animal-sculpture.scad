// Clay elephant
// also: animal sculpture, elephant sculpture, clay animal, elephant figurine, pottery animal
// An elephant with its trunk held high, shaped by hand from clay. The blanket on its back is painted on.
place("desk");
body = 130;       // how long the body is
legs = 52;        // how long the legs are
leg = 32;         // how thick the legs are
ears = 62;        // how big the ears are
trunk = 80;       // how long the trunk is
b = body/2; w = b*0.62; hb = b*0.66; z = legs + hb*0.82; grey = "#8d9bab"; hx = -b - 6; hz = z + hb*0.42; hr = w*0.8;
path = [for (t = [0 : 0.125 : 1]) [hx - hr*0.55 - trunk*0.55*sin(t*150), 0, hz - hr*0.25 - trunk*0.35*sin(t*180) + trunk*0.95*t*t]];
module egg(p, s) translate(p) scale(s) sphere(r = 1);
piece("elephant", "clay", grey) {
  egg([0, 0, z], [b, w, hb]); egg([b*0.35, 0, z + 2], [b*0.62, w*0.98, hb*0.95]); egg([hx, 0, hz], [hr, hr*0.86, hr]); egg([hx - hr*0.35, 0, hz - hr*0.25], [hr*0.62, hr*0.62, hr*0.6]);
  hull() { egg([-b*0.6, 0, z + 2], [w*0.7, w*0.7, w*0.7]); egg([hx + 8, 0, hz - 3], [hr*0.7, hr*0.65, hr*0.7]); }
  for (x = [-0.52, 0.55], y = [-1, 1]) translate([x*b, y*w*0.52, 0]) { cylinder(d1 = leg, d2 = leg*0.9, h = z*0.9); cylinder(d1 = leg*1.16, d2 = leg, h = 9); }
  for (i = [0 : len(path) - 2]) hull() for (j = [i, i + 1]) translate(path[j]) sphere(d = leg*(0.82 - 0.05*j));
  for (y = [-1, 1]) translate([hx + 6, y*hr*0.72, hz + 2]) rotate([0, 0, y*-32]) hull() { translate([0, 0, ears*0.16]) rotate([90, 0, 0]) cylinder(d = ears*0.62, h = 7, center = true); translate([ears*0.34, 0, 0]) rotate([90, 0, 0]) cylinder(d = ears*0.74, h = 6, center = true); translate([ears*0.12, 0, -ears*0.36]) rotate([90, 0, 0]) cylinder(d = ears*0.34, h = 6, center = true); }
  hull() { translate([b*0.95, 0, z + 14]) sphere(d = 8); translate([b + 13, 0, z - 14]) sphere(d = 6); } translate([b + 13, 0, z - 17]) scale([1, 1, 1.5]) sphere(d = 9);
}
for (y = [-1, 1]) { piece("tusk", "clay", "#fff8e6") hull() { translate([hx - hr*0.62, y*hr*0.5, hz - hr*0.5]) sphere(d = 8); translate([hx - hr*1.35, y*hr*0.62, hz - hr*0.62]) sphere(d = 4); } piece("eye", "clay", "#1f2126") translate([hx - hr*0.6, y*hr*0.66, hz + hr*0.32]) sphere(d = 7); }
module cover(o, x) intersection() { difference() { egg([0, 0, z], [b + o, w + o, hb + o]); egg([0, 0, z], [b - 1, w - 1, hb - 1]); } translate([-x, -2*w, z - hb*0.12]) cube([2*x, 4*w, 3*hb]); }
piece("painted blanket", "clay", "#d8372e") cover(2.6, b*0.42);
for (x = [-0.48, 0.4]) piece("gold edge", "clay", "#f6b81c") intersection() { cover(3.6, b*0.48); translate([x*b, -2*w, 0]) cube([b*0.08, 4*w, 4*hb]); }
