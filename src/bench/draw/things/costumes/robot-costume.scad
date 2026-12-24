// Robot costume
// also: cardboard robot costume, robot suit, robot fancy dress, box robot, robot outfit
// Two cardboard boxes, one to wear on the body and one on the head, with a panel of dials and bendy foil tubes for the arms.
place("body");
body_width = 420;  // how wide the body box is
body_height = 450; // how high the body box is
body_depth = 270;  // how deep the body box is
head = 270;        // how wide the head box is
arm = 300;         // how long the arms are
rings = 8;         // how many rings each arm has
card = 7;          // how thick the cardboard is
w = body_width/2; d = body_depth/2; h = head/2; hh = head*0.86; hd = min(d, h*0.88); top = body_height; ar = min(62, d*0.5); za = top - ar - 45;
module box(x, y, z0, z, c, n) {
  piece(str(n, " front"), "cardboard", c) difference() { translate([-x, -y, z0]) cube([2*x, card, z]); children(); }
  piece(str(n, " back"), "cardboard", c) translate([-x, y - card, z0]) cube([2*x, card, z]);
  for (s = [-1, 1]) piece(str(n, " side"), "cardboard", c) difference() { translate([s > 0 ? x - card : -x, -y + card, z0]) cube([card, 2*y - 2*card, z]); if (z0 == 0) translate([0, 0, za]) rotate([0, s*90, 0]) cylinder(r = ar - 14, h = 900); }
  piece(str(n, " top"), "cardboard", c) difference() { translate([-x + card, -y + card, z0 + z - card]) cube([2*x - 2*card, 2*y - 2*card, card]); if (z0 == 0) translate([0, 0, z - 50]) scale([1, min(1, hd*0.86/(h*0.8)), 1]) cylinder(r = h*0.8, h = 99); }
}
module eyes(r, n) for (s = [-1, 1]) translate([s*h*0.42, -hd, top + hh*0.64]) rotate([90, 0, 0]) translate([0, 0, -n]) cylinder(r = r, h = 2*n);
box(w, d, 0, top, "#b9c1ca", "body");
box(h, hd, top, hh, "#cfd5db", "head") { eyes(h*0.23, 50); translate([0, -hd, top + hh*0.24]) for (i = [-3 : 3]) translate([i*h*0.13, 0, 0]) cube([h*0.07, 50, hh*0.13], center = true); }
for (s = [-1, 1]) {
  piece("eye ring", "foam", "#f3a712") translate([s*h*0.42, -hd, top + hh*0.64]) rotate([90, 0, 0]) difference() { cylinder(r = h*0.34, h = 10); translate([0, 0, -1]) cylinder(r = h*0.23, h = 12); }
  piece("ear", "foam", "#e4572e") translate([s*h, 0, top + hh*0.55]) rotate([0, s*90, 0]) { cylinder(r = 34, h = 10); cylinder(r1 = 20, r2 = 12, h = 34); }
  piece("arm tube", "aluminium", "#dfe4e8") difference() { translate([s*(w - ar*0.35), 0, za + ar*0.25]) rotate([0, s*146, 0]) rotate_extrude() polygon(concat([for (i = [0 : 2*rings]) [ar - (i%2 ? 10 : 0), i*arm/rings/2]], [for (i = [2*rings : -1 : 0]) [ar - 3 - (i%2 ? 10 : 0), i*arm/rings/2]])); translate([-w, -d*2, 0]) cube([2*w, 4*d, 2*top]); }
}
piece("panel", "cardboard", "#2b3a55") translate([-w*0.72, -d - card, top*0.3]) cube([w*1.44, card, top*0.44]);
translate([0, -d - card, top*0.52]) rotate([90, 0, 0]) {
  for (s = [-1, 1]) { piece("dial", "card", "#f8f4ea") translate([s*w*0.42, top*0.08, 0]) cylinder(r = w*0.2, h = 1); piece("needle", "card", "#e4344f") translate([s*w*0.42, top*0.08, 1]) rotate(s*35) translate([-2.5, -6, 0]) cube([5, w*0.18, 1]); }
  for (i = [0 : 5]) piece("bottle cap", "bought", ["#e4344f", "#f3a712", "#37b36b", "#3f8efc", "#f3a712", "#e4344f"][i]) translate([(i - 2.5)*w*0.22, -top*0.13, 0]) cylinder(d1 = 32, d2 = 26, h = 7);
}
piece("antenna wire", "steel", "#8d97a1") translate([0, 0, top + hh]) cylinder(d = 5, h = 70);
piece("antenna ball", "foam", "#e4344f") difference() { translate([0, 0, top + hh + 84]) sphere(d = 38); translate([0, 0, top + hh]) cylinder(d = 5, h = 70); }
