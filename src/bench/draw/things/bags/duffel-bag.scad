// Duffel bag
// also: gym bag, sports bag, travel bag, holdall, weekend bag
// A round bag that lies on its side, with a long zip on top and two handles joined by a grip.
place("floor");
length = 520;         // how long it is
across = 270;         // how thick it is across
strap = 40;           // how wide the webbing is
handle_height = 130;  // how high the handles stand above it
cloth = 3;            // how thick the cloth is
holds(10, "clothes and shoes", "bag");
r = across/2; w = length*0.2; web = 3; lean = atan((r*0.35 - 5)/handle_height);
module bar(o, l) translate([0, 0, r]) rotate([0, 90, 0]) cylinder(r = r + o, h = l, center = true);
module roll(o) hull() { bar(o - 14, length + 2*o); bar(o, length + 2*o - 28); }
module ends(k) for (s = k) translate([s*(length/2 - 16 + 200), 0, r]) cube([400, 2*across, 2*across], center = true);
piece("bag", "canvas", "#23395d") difference() { roll(0); roll(-cloth); translate([0, 0, across]) cube([length*0.82, 14, 40], center = true); ends([-1, 1]); }
for (s = [-1, 1]) {
  piece("end", "canvas", "#f28f3b") difference() { intersection() { roll(0); ends([s]); } roll(-cloth); }
  piece("strap", "webbing cloth", "#14213d") difference() { translate([s*w, 0, 0]) bar(web, strap); bar(0, length); translate([-length/2, -r*0.35, r]) cube([length, r*0.7, across]); }
}
piece("zip", "bought", "#c9ccd0") translate([0, 0, across - 3]) { cube([length*0.82, 14, 2.4], center = true); for (i = [0 : 40]) translate([length*0.8*(i/40 - 0.5), 0, 1.5]) cube([4, 7, 2.4], center = true); translate([length*0.36, 0, 3]) cube([18, 11, 5], center = true); translate([length*0.36 + 18, 0, 5]) cube([26, 7, 2], center = true); }
module arch(o) hull() { for (s = [-1, 1]) translate([s*(w - 40), handle_height - 40]) circle(r = 40 + o); translate([-w - o, 0]) square([2*w + 2*o, 1]); }
base = r + sqrt(r*r - r*r*0.35*0.35);
for (t = [-1, 1]) piece("handle", "webbing cloth", "#14213d") difference() {
  translate([0, t*r*0.35, base]) rotate([t*lean, 0, 0]) rotate([90, 0, 0]) linear_extrude(web, center = true) difference() { arch(strap/2); arch(-strap/2); translate([strap/2 - w, -5]) square([2*w - strap, 10]); }
  bar(0.01, length); }
piece("grip", "leather", "#f28f3b") translate([0, 0, base + handle_height*cos(lean)]) rotate([0, 90, 0]) difference() { hull() for (x = [-1, 1]) translate([x*strap*0.36, 0, 0]) cylinder(r = 13, h = 110, center = true); cube([strap + 1, 17, 120], center = true); }
