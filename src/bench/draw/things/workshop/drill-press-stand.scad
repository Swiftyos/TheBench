// Drill press stand
// also: drill stand, stand for a hand drill, drill guide stand, hand drill holder
// It turns a hand drill into a drill press. Pull the lever and the drill goes straight down, so that every hole is upright and just as deep as you want.
place("desk");
height = 480;     // how high the post is
base = 300;       // how deep the base is
wide = 200;       // how wide the base is
post = 30;        // how thick the post is
reach = 130;      // how far the drill is from the post
thick = 27;       // how thick the wood is
py = base/2 - 55; dy = py - reach; zc = height*0.56; oak = "#a9713b"; steel = "#c3c8cd"; dark = "#26292d"; orange = "#e8862e"; block = 94;
piece("base", "hardwood", oak) translate([0, 0, thick/2]) { cube([wide, base, thick], center = true); fillet(14, "upright"); chamfer(3, "top"); cut(4, "top") translate([0, dy]) circle(d = 46); for (s = [-1, 1]) cut() translate([s*wide*0.33, dy, 0]) linear_extrude(99, center = true) hull() { translate([0, -38]) circle(d = 9); translate([0, 38]) circle(d = 9); } }
piece("post foot", "aluminium", steel) translate([0, py, thick]) difference() { union() { linear_extrude(8) offset(10) square(62, center = true); cylinder(d = post + 18, h = 42); } translate([0, 0, -1]) cylinder(d = post, h = 99); }
piece("post", "steel", steel) translate([0, py, thick]) difference() { cylinder(d = post, h = height); translate([0, 0, -1]) cylinder(d = post - 3, h = height + 2); }
piece("post cap", "rubber", dark) translate([0, py, thick + height]) { cylinder(d = post + 6, h = 8); translate([0, 0, -14]) cylinder(d = post - 3.4, h = 15); }
piece("top bracket", "hardwood", oak) translate([0, py - 14, thick + height - 50]) { cube([60, 90, 44], center = true); fillet(8, "upright"); hole(post, [0, 14]); }
slides([0, 0, -1], by = 70) translate([0, 0, zc]) {
  piece("carriage", "hardwood", "#c98f52") translate([0, (py + dy)/2, block/2]) difference() { linear_extrude(block, center = true) hull() { translate([0, reach/2]) circle(d = post + 40); translate([0, -reach/2]) circle(d = 84); } for (p = [[reach/2, post + 0.6], [-reach/2, 48]]) translate([0, p[0], 0]) cylinder(d = p[1], h = 999, center = true); translate([0, -reach/2, 34]) cube([120, 100, 60], center = true); translate([0, -reach/2, -34]) cube([120, 100, 40], center = true); }
  piece("drill", "bought", orange) translate([0, dy, 0]) { translate([0, 0, 14]) cylinder(d = 47.6, h = 60); translate([0, 0, 40]) cylinder(d = 66, h = 130); translate([0, 0, 170]) cylinder(d1 = 66, d2 = 48, h = 16); translate([0, -22, 96]) rotate([82, 0, 0]) linear_extrude(118) offset(10) square([18, 26], center = true); }
  piece("trigger", "bought", dark) translate([0, dy - 50, 82]) cube([14, 26, 20], center = true);
  piece("battery pack", "bought", dark) translate([0, dy - 158, 110]) rotate([-8, 0, 0]) { cube([62, 44, 104], center = true); fillet(8, "all"); }
  turns([0, dy, 0], [0, 0, 1]) { piece("chuck", "bought", dark) translate([0, dy, -34]) { translate([0, 0, 14]) cylinder(d = 42, h = 34); cylinder(d1 = 22, d2 = 42, h = 14); } piece("drill bit", "bought", steel) translate([0, dy, -94]) { translate([0, 0, 3]) linear_extrude(62, twist = 700) scale([1, 0.62]) circle(d = 9); cylinder(d1 = 0.5, d2 = 6, h = 4); } }
}
turns([34, py - 40, thick + height - 50], [1, 0, 0]) { piece("lever", "steel", dark) sweep([[36, py + 6, thick + height - 44], [36, py - 90, thick + height - 62], [36, py - 190, thick + height - 50]], d = 12, bend = 60);
  piece("lever knob", "bought", "#cf3a2b") translate([36, py - 196, thick + height - 48]) sphere(d = 36); piece("lever pivot", "bought", steel) translate([28, py - 40, thick + height - 52]) rotate([0, 90, 0]) cylinder(d = 22, h = 18); }
piece("spring", "bought", "#8d9298") translate([0, py, 0]) for (i = [0 : 1]) translate([0, 0, zc + block + (i*0.5)*(thick + height - 72 - zc - block)]) linear_extrude((thick + height - 72 - zc - block)/2, twist = -360*4) translate([post/2 + 3, 0]) circle(d = 4);
piece("depth stop", "aluminium", dark) translate([0, py, zc - 96]) { difference() { cylinder(d = post + 18, h = 20); translate([0, 0, -1]) cylinder(d = post, h = 99); } translate([post/2 + 8, 0, 10]) rotate([0, 90, 0]) { cylinder(d = 7, h = 14); translate([0, 0, 12]) cylinder(d = 26, h = 10, $fn = 6); } }
piece("wood being drilled", "wood", "#f0d9a8") translate([0, dy, thick + 22]) cube([150, 90, 44], center = true);
