// Gift box
// also: present box, gift, wrapped present, box with a lid, favour box
// A cardboard box with a lid that lifts off, and a ribbon with a big bow on top. The ribbon is glued on, so that you can use the box again.
place("desk");
width = 180;      // how wide the box is
depth = 180;      // how deep the box is
height = 130;     // how high the box is
lid = 42;         // how high the lid is
ribbon = 28;      // how wide the ribbon is
wall = 3;         // how thick the cardboard is
w = width; d = depth; H = height; g = wall + 0.4; gold = "#f6b81c"; red = "#d8262c"; r = ribbon/2; z = H - lid;
module tray(x, y, h) difference() { translate([-x/2, -y/2, 0]) cube([x, y, h]); translate([-x/2 + wall, -y/2 + wall, wall]) cube([x - 2*wall, y - 2*wall, h]); }
piece("box", "cardboard", red) tray(w, d, H);
for (a = [0 : 3]) rotate(a*90) { half = a % 2 == 0 ? d/2 : w/2; across = a % 2 == 0 ? w : d;
  piece("side ribbon", "ribbon", gold) translate([-r, -half - 1, 0]) cube([ribbon, 1, z - 0.6]);
  for (k = [-3 : 3], j = [0, 1]) if (abs(k) > 0 && (abs(k*across/7) + 9 < across/2)) piece("dot", "paper", "#ffffff") translate([k*across/7, -half, z*(j == 0 ? 0.28 : 0.72) + (k % 2 == 0 ? 0 : z*0.2 - j*z*0.0)]) rotate([90, 0, 0]) cylinder(d = 11, h = 0.6, $fn = 16); }
slides([0, 0, 1], by = lid + 30) translate([0, 0, H + 0.2]) {
  piece("lid", "cardboard", "#b81d22") mirror([0, 0, 1]) translate([0, 0, -wall]) tray(w + 2*g, d + 2*g, lid + wall);
  for (a = [0, 90]) rotate(a) { half = (a == 0 ? d : w)/2 + g; piece("lid ribbon", "ribbon", gold) { translate([-r, -half - 1, wall + (a/90)*0.0]) cube([ribbon, 2*half + 2, 1]); for (s = [0, 180]) rotate(s) translate([-r, -half - 1, -lid]) cube([ribbon, 1, lid + wall]); } }
  translate([0, 0, wall + 1]) { piece("bow", "ribbon", "#ffcf45") { for (a = [20, 160, 200, 340]) rotate(a) rotate([90, 0, 0]) linear_extrude(ribbon, center = true) difference() { hull() { circle(r = 2); translate([48, 22]) circle(r = 21); } hull() { translate([4, 2]) circle(r = 0.6); translate([48, 22]) circle(r = 19); } translate([-10, -10]) square([90, 10]); } translate([0, 0, 13]) scale([1, 1, 0.9]) sphere(r = 15); cylinder(r = 13, h = 12); }
    for (a = [262, 305]) piece("ribbon end", "ribbon", "#ffcf45") rotate(a) translate([10, -r, 0.2]) linear_extrude(1.2) polygon([[0, 3], [66, 0], [58, r], [66, ribbon], [0, ribbon - 3]]); }
}
