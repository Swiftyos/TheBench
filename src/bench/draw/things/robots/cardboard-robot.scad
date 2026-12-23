// Cardboard robot
// also: box robot, robot from boxes, paper robot, robot model from cardboard, kids robot
// Boxes and tubes, glued together and painted. The head turns and the arms swing on split pins, and there's a control panel to play with.
place("floor");
width = 300;      // how wide the body is
body = 340;       // how high the body is
deep = 200;       // how deep the body is
head = 220;       // how wide the head is
leg = 200;        // how long the legs are
arm = 230;        // how long the arms are
card = 4;         // how thick the cardboard is
kraft = "#c99a62"; foil = "#c9ced6"; red = "#e8452f"; blue = "#2f7fc4"; gold = "#ffc93c"; dark = "#26282c"; white = "#f7f5ef"; teal = "#1fa59a"; foot = 54; zb = foot + leg; zn = zb + body; hh = head*0.8; hd = head*0.8; zh = zn + 34; sz = zb + body*0.82; tube = 64;
module box(n, s, c) piece(n, "cardboard", c) difference() { translate([-s[0]/2, -s[1]/2, 0]) cube(s); translate([-s[0]/2 + card, -s[1]/2 + card, card]) cube([s[0] - 2*card, s[1] - 2*card, s[2] - 2*card]); }
module pipe(n, d, h, c) piece(n, "bought", c) difference() { cylinder(d = d, h = h); translate([0, 0, -1]) cylinder(d = d - 2*card, h = h + 2); }
module spot(n, c, d, x, z, h, y) piece(n, "bought", c) translate([x, y, z]) rotate([90, 0, 0]) cylinder(d = d, h = h);
translate([0, 0, zb]) box("body", [width, deep, body], foil);
for (s = [-1, 1]) { translate([s*width*0.25, -20, 0]) box("foot", [width*0.4, deep*0.95, foot], red); translate([s*width*0.25, 0, foot]) { pipe("leg", width*0.26, leg, kraft); for (i = [0 : 2]) piece("leg ring", "bought", blue) translate([0, 0, leg*(0.2 + i*0.27)]) difference() { cylinder(d = width*0.26 + 8, h = 16); translate([0, 0, -1]) cylinder(d = width*0.26, h = 18); } }
  opens([s*width/2, 0, sz], [1, 0, 0], by = 50) { piece("shoulder", "bought", gold) translate([s*(width/2 + 0.2), 0, sz]) rotate([0, s*90, 0]) cylinder(d = 80, h = 20);
    translate([s*(width/2 + 20 + tube/2), 0, sz + 24]) rotate([s < 0 ? 150 : 14, 0, 0]) translate([0, 0, -arm]) { pipe("arm", tube, arm, kraft); piece("cuff", "bought", red) translate([0, 0, 0]) difference() { cylinder(d = tube + 8, h = 30); translate([0, 0, -1]) cylinder(d = tube, h = 40); }
      piece("claw", "cardboard", blue) translate([0, 0, 24]) rotate([90, 0, 0]) linear_extrude(card*2, center = true) difference() { union() { translate([-tube/2 + card, -30]) square([tube - 2*card, 30]); translate([0, -58]) circle(d = 84); } translate([0, -66]) circle(d = 46); translate([-18, -130]) square([36, 66]); } } } }
pipe_ = 90; translate([0, 0, zn]) pipe("neck", pipe_, 34, kraft);
turns([0, 0, zn], [0, 0, 1]) translate([0, 0, zh]) {
  box("head", [head, hd, hh], foil);
  for (s = [-1, 1]) { piece("eye", "bought", white) translate([s*head*0.22, -hd/2, hh*0.6]) rotate([90, 0, 0]) cylinder(d = head*0.3, h = 14); piece("pupil", "paper", dark) translate([s*head*0.22, -hd/2 - 14, hh*0.6]) rotate([90, 0, 0]) cylinder(d = head*0.15, h = 1); piece("ear", "bought", red) translate([s*head/2, 0, hh*0.55]) rotate([0, s*90, 0]) { cylinder(d = 74, h = 16); translate([0, 0, 16]) cylinder(d = 30, h = 22); } }
  piece("mouth", "paper", dark) translate([0, -hd/2, hh*0.2]) rotate([90, 0, 0]) linear_extrude(1) square([head*0.5, hh*0.17], center = true);
  piece("teeth", "paper", white) translate([0, -hd/2 - 1, hh*0.2]) rotate([90, 0, 0]) linear_extrude(1) for (i = [-2 : 2]) translate([i*head*0.095, 0]) square([head*0.07, hh*0.11], center = true);
  piece("antenna", "bought", gold) translate([0, 0, hh]) { cylinder(d1 = 60, d2 = 30, h = 24); cylinder(d = 10, h = 74); translate([0, 0, 84]) sphere(d = 34); }
}
piece("control panel", "cardboard", teal) translate([0, -deep/2 - card, zb + body*0.52]) translate([-width*0.36, 0, -body*0.22]) cube([width*0.72, card, body*0.52]);
for (i = [0 : 2]) spot("button", [red, gold, blue][i], 36, (i - 1)*width*0.22, zb + body*0.42, 12, -deep/2 - card);
spot("dial", white, 84, -width*0.15, zb + body*0.67, 6, -deep/2 - card);
piece("needle", "cardboard", red) translate([-width*0.15, -deep/2 - card - 6, zb + body*0.67]) rotate([90, -40, 0]) linear_extrude(card) polygon([[-5, -8], [5, -8], [1, 34], [-1, 34]]);
piece("heart", "paper", red) translate([width*0.2, -deep/2 - card, zb + body*0.65]) rotate([90, 0, 0]) linear_extrude(1) { rotate(45) square(28, center = true); for (s = [-1, 1]) translate([s*9.9, 9.9]) circle(d = 28); }
