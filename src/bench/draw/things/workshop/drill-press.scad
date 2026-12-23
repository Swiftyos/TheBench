// Drill press
// also: pillar drill, bench drill, drilling machine, column drill
// A drill on a strong post. Turn the three handles and it goes straight down into the work, which sits on a table that moves up and down.
place("desk");
height = 860;     // how high the post is
post = 60;        // how thick the post is
base = 420;       // how deep the base is
wide = 270;       // how wide the base is
table = 260;      // how wide the table is
work = 330;       // how high the table is
holds(10, "the work", "table");
green = "#2f7d5b"; steel = "#c3c8cd"; dark = "#26292d"; red = "#cf3a2b"; py = base/2 - 85; dy = py - 175; zh = height - 230; hh = 170;
module block(x, y, z) cube([x, y, z], center = true);
module post_hole() translate([0, py, 0]) cylinder(d = post + 0.4, h = 9999, center = true);
piece("base", "bought", green) difference() { union() { translate([0, 0, 0]) linear_extrude(26) offset(24) square([wide - 48, base - 48], center = true); translate([0, py, 0]) cylinder(d1 = post + 70, d2 = post + 34, h = 80); } post_hole(); for (s = [-1, 1]) translate([s*wide*0.27, dy + 10, 0]) linear_extrude(99, center = true) hull() { translate([0, -55]) circle(d = 14); translate([0, 55]) circle(d = 14); } }
piece("post", "steel", steel) translate([0, py, 0]) difference() { cylinder(d = post, h = height - 20); translate([0, 0, -1]) cylinder(d = post - 8, h = height); }
turns([0, py, 0], [0, 0, 1]) { piece("table arm", "bought", green) difference() { union() { translate([0, py, work - 96]) cylinder(d = post + 36, h = 84); translate([0, dy, work - 60]) cylinder(d = 80, h = 42); translate([0, (py + dy)/2, work - 46]) block(56, py - dy - 40, 50); } post_hole(); }
  piece("table", "bought", "#8d9298") translate([0, dy, work - 18]) difference() { linear_extrude(18) offset(16) square(table - 32, center = true); cylinder(d = 22, h = 99, center = true); for (a = [45 : 90 : 315]) rotate(a) translate([table*0.33, 0, 0]) linear_extrude(99, center = true) hull() { translate([-34, 0]) circle(d = 13); translate([34, 0]) circle(d = 13); } }
  piece("table lever", "bought", dark) translate([-post/2 - 17, py, work - 54]) rotate([0, -90, 0]) { cylinder(d = 20, h = 20); translate([0, 0, 14]) rotate([0, 0, 30]) translate([0, -62, 0]) rotate([-90, 0, 0]) { cylinder(d = 11, h = 66); sphere(d = 20); } } }
piece("head", "bought", green) difference() { translate([0, (py + dy)/2, zh]) linear_extrude(hh) hull() { translate([0, (py - dy)/2]) circle(d = post + 70); translate([0, (dy - py)/2]) circle(d = 126); translate([0, -20]) square([150, 100], center = true); } post_hole(); translate([0, dy, zh - 1]) cylinder(d = 52, h = 120); }
opens([0, py + 90, zh + hh], [1, 0, 0], by = -70) piece("belt cover", "bought", dark) translate([0, 0, zh + hh]) { linear_extrude(74) hull() { translate([0, dy]) circle(d = 160); translate([0, py + 96]) circle(d = 120); } fillet(16, "top"); }
piece("motor", "bought", dark) translate([0, py + 106, zh - 60]) { cylinder(d = 130, h = hh + 58); translate([0, 0, -16]) cylinder(d1 = 100, d2 = 130, h = 17); translate([0, -56, 150]) block(80, 60, 60); }
slides([0, 0, -1], by = 60) translate([0, dy, 0]) {
  piece("quill", "steel", steel) translate([0, 0, zh - 44]) cylinder(d = 50, h = 120);
  turns([0, 0, 0], [0, 0, 1]) { piece("chuck", "bought", "#8d9298") translate([0, 0, zh - 104]) { translate([0, 0, 22]) cylinder(d = 52, h = 38.6); cylinder(d1 = 26, d2 = 52, h = 22); } piece("drill bit", "bought", steel) translate([0, 0, zh - 194]) { translate([0, 0, 4]) linear_extrude(90, twist = 800) scale([1, 0.62]) circle(d = 11); cylinder(d1 = 0.5, d2 = 7, h = 5); } } }
turns([0, dy + 34, zh + 62], [1, 0, 0]) translate([60, dy + 34, zh + 62]) rotate([0, 90, 0]) { piece("feed hub", "bought", steel) { cylinder(d = 60, h = 26); cylinder(d = 44, h = 50); }
  for (a = [20 : 120 : 260]) { piece("feed handle", "steel", steel) rotate(a) translate([18, 0, 40]) rotate([0, 78, 0]) cylinder(d = 12, h = 145); piece("handle knob", "bought", dark) rotate(a) translate([18, 0, 40]) rotate([0, 78, 0]) translate([0, 0, 145]) sphere(d = 32); } }
piece("switch", "bought", dark) translate([-34, dy - 64, zh + 92]) block(46, 16, 74); piece("stop button", "bought", red) translate([-34, dy - 72, zh + 76]) rotate([90, 0, 0]) cylinder(d = 30, h = 10); piece("start button", "bought", "#46a35f") translate([-34, dy - 72, zh + 112]) rotate([90, 0, 0]) cylinder(d = 18, h = 5);
piece("work", "wood", "#e8c88f") translate([0, dy, work + 22]) block(170, 100, 44);
