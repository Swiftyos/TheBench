// Garden gate
// also: gate, wooden gate, side gate, picket gate, arched gate
// Upright boards on two cross rails with a slanting brace, so it can't sag. It swings on two hinges and shuts with a latch.
place("ground");
width = 950;      // how wide the gate is
height = 1150;    // how high the gate is in the middle
boards = 8;       // how many upright boards there are
drop = 150;       // how much lower the top is at the sides
thick = 22;       // how thick the boards are
post = 100;       // how thick the posts are
under = 60;       // how far the gate is off the ground
w = width/2; px = w + 12 + post/2; low = under + 130; high = height - drop - 150; c = "#3f7f73"; pitch = width/boards; back = post/2;
function top(x) = height - drop*(x/w)*(x/w);
for (s = [-1, 1]) translate([s*px, 0, 0]) {
  piece("post", "wood", "#8a5a34") translate([0, 0, 4 + (height + 60)/2]) cube([post, post, height + 60], center = true);
  piece("post cap", "wood", "#c79a63") translate([0, 0, height + 64]) { linear_extrude(22) square(post + 24, center = true); translate([0, 0, 22]) linear_extrude(40, scale = 0.1) square(post, center = true); }
  piece("post spike", "bought", "#3a3d40") difference() { translate([0, 0, 75]) cube([post + 6, post + 6, 150], center = true); translate([0, 0, 504]) cube([post, post, 1000], center = true); }
}
opens([-w - 6, back + 8, 0], [0, 0, 1], by = 95) {
  for (i = [0 : boards - 1]) { x = (i - (boards - 1)/2)*pitch; a = x - pitch/2 + 4; b = x + pitch/2 - 4; piece("board", "wood", c) translate([0, back - 22 - thick/2, 0]) rotate([90, 0, 0]) linear_extrude(thick, center = true) polygon([[a, under], [b, under], [b, top(b)], [a, top(a)]]); }
  for (z = [low, high]) piece("rail", "wood", "#2f665c") translate([0, back - 11, z]) cube([width - 8, 22, 100], center = true);
  piece("brace", "wood", "#2f665c") translate([0, back - 11, 0]) rotate([90, 0, 0]) linear_extrude(22, center = true) polygon([[-w + 20, low + 50], [-w + 130, low + 50], [w - 20, high - 50], [w - 130, high - 50]]);
  for (z = [low, high]) piece("strap hinge", "bought", "#2b2d30") translate([-w - 6, back, z]) { translate([0, 8, -22]) difference() { cylinder(d = 22, h = 44); translate([0, 0, -1]) cylinder(d = 12, h = 50); } translate([10, 4, 0]) rotate([-90, 0, 0]) translate([0, 0, -4]) linear_extrude(4) polygon([[0, -22], [310, -10], [325, 0], [310, 10], [0, 22]]); }
  piece("latch", "bought", "#2b2d30") translate([w - 60, back, high]) { translate([0, 2, 0]) cube([70, 4, 60], center = true); translate([10, 8, 0]) cube([110, 8, 16], center = true); translate([-20, 12, 0]) sphere(d = 24, $fn = 14); }
}
piece("latch catch", "bought", "#2b2d30") translate([w + 12, back, high]) { translate([22, 2, 0]) cube([44, 4, 60], center = true); translate([14, 9, -14]) cube([12, 18, 8], center = true); translate([14, 16, 0]) cube([12, 4, 36], center = true); }
for (z = [low, high]) piece("hinge pin", "bought", "#2b2d30") translate([-w - 6, back + 8, z]) { translate([0, 0, -34]) cylinder(d = 12, h = 66); translate([-46, -5, -29]) cube([96, 6, 12], center = true); }
