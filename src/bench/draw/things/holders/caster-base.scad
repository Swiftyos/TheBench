// Caster base
// also: plant caddy, dolly, rolling base, castor base, furniture dolly, moving dolly, base on wheels
// A low slatted platform on four wheels that swivel, so one person can roll a heavy plant pot or a bin about.
place("floor");
width = 380;      // how wide it is
depth = 380;      // how deep it is
slats = 5;        // how many slats there are
board = 20;       // how thick the boards are
wheel = 50;       // how big the wheels are
gap = 9;          // how wide the gaps are
holds(40, "a big plant pot", "slat");
w = (depth - (slats - 1)*gap)/slats; hc = wheel + 24; bx = width/2 - 42; by_ = depth/2 - 37; st = "#aeb7bc"; ww = wheel*0.42;
for (s = [-1, 1]) piece("cross board", "wood", "#c98f52") translate([s*bx, 0, hc + board/2]) cube([70, depth - 16, board], center = true);
for (i = [0 : slats - 1]) piece("slat", "wood", i % 2 ? "#e2b877" : "#d9a35f") translate([0, -depth/2 + w/2 + i*(w + gap), hc + board]) linear_extrude(board) offset(8) square([width - 16, w - 16], center = true);
for (x = [-1, 1], y = [-1, 1]) translate([x*bx, y*by_, 0]) {
  piece("caster plate", "bought", st) translate([0, 0, hc - 3]) { linear_extrude(3) offset(5) square([50, 50], center = true); translate([0, 0, -5]) cylinder(d = 38, h = 5.1); }
  turns([0, 0, 0], [0, 0, 1]) rotate(x*24 + (y > 0 ? 0 : 180)) {
    piece("caster fork", "bought", "#8a9196") { translate([0, 0, hc - 15]) cylinder(d1 = 34, d2 = 40, h = 7); for (s = [-1, 1]) translate([s*(ww/2 + 2.6), 0, 0]) rotate([90, 0, 90]) linear_extrude(3, center = true) hull() { translate([-14, hc - 15]) square([28, 4]); translate([15, wheel/2]) circle(d = 16); } }
    turns([0, 15, wheel/2], [1, 0, 0]) { piece("caster wheel", "bought", "#e07a3f") translate([0, 15, wheel/2]) rotate([0, 90, 0]) rotate_extrude() polygon([[4.2, -ww/2], [wheel*0.32, -ww/2], [wheel*0.36, -ww/2 + 2], [wheel*0.42, -ww/2], [wheel/2 - 2, -ww/2], [wheel/2, -ww/2 + 3], [wheel/2, ww/2 - 3], [wheel/2 - 2, ww/2], [wheel*0.42, ww/2], [wheel*0.36, ww/2 - 2], [wheel*0.32, ww/2], [4.2, ww/2]]); }
    piece("caster axle", "bought", "#c3cbd0") translate([0, 15, wheel/2]) rotate([0, 90, 0]) { cylinder(d = 8, h = ww + 10, center = true); for (s = [-1, 1]) translate([0, 0, s*(ww/2 + 6)]) cylinder(d = 13, h = 4, center = true, $fn = 6); }
  }
}
