// Mailbox
// also: letterbox, post box, letter box, country mailbox
// A round-topped box on a post by the road. Put the red flag up, and the postman knows there's a letter to collect.
place("ground");
height = 1080;    // how high the box is off the ground
length = 480;     // how long the box is
width = 180;      // how wide the box is
wall_h = 120;     // how high the straight sides are
post = 100;       // how thick the post is
number = 27;      // the house number
W = width/2; L = length/2; wd = "#a5713f"; c = "#2f7d8a"; red = "#d0392c"; steel = "#c9ced3"; zb = height - 22; ya = -40;
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module arch(g) { translate([-W - g, -g]) square([width + 2*g, wall_h + g]); translate([0, wall_h]) circle(r = W + g, $fn = 40); }
piece("post spike", "bought", "#3a3d40") difference() { translate([0, 0, 75]) cube([post + 6, post + 6, 150], center = true); translate([0, 0, 504]) cube([post, post, 1000], center = true); }
piece("post", "wood", wd) translate([0, 0, 4 + (zb - 100 - 4)/2]) cube([post, post, zb - 104], center = true);
piece("arm", "wood", wd) translate([0, ya, zb - 50]) cube([75, length*0.95, 100], center = true);
piece("brace", "wood", wd) rotate([90, 0, 90]) linear_extrude(47, center = true) polygon([[-post/2, zb - 360], [-post/2, zb - 280], [-post/2 - 105, zb - 100], [-post/2 - 180, zb - 100]]);
piece("base board", "wood", "#c79a63") translate([0, ya, height - 11]) cube([width - 4, length - 20, 22], center = true);
translate([0, ya, height]) {
  piece("box", "steel", c) { rotate([90, 0, 0]) linear_extrude(length, center = true) difference() { arch(0); offset(-1.5) arch(0); } translate([0, L - 1, 0]) flat(2) arch(0); }
  opens([0, -L, 6], [1, 0, 0], by = 95) { piece("door", "steel", c) { translate([0, -L - 1, 0]) flat(2) arch(4); } piece("door knob", "bought", steel) translate([0, -L - 2, wall_h + W*0.62]) rotate([90, 0, 0]) { cylinder(d = 12, h = 14); translate([0, 0, 18]) sphere(d = 24, $fn = 14); }
    piece("number", "paper", "#f7f3e6") translate([0, -L - 2, wall_h*0.62]) flat(0.8) text(str(number), size = width*0.42, halign = "center", valign = "center"); }
  turns([-W - 6, -L*0.35, wall_h*0.55], [1, 0, 0]) piece("red flag", "steel", red) translate([-W - 4.5, -L*0.35, wall_h*0.55]) rotate([90, 0, 90]) linear_extrude(3, center = true) { circle(d = 34); translate([-9, 0]) square([18, 210]); translate([-9, 130]) square([110, 80]); }
  piece("flag pivot", "bought", steel) translate([-W - 5, -L*0.35, wall_h*0.55]) rotate([0, 90, 0]) { cylinder(d = 8, h = 18, center = true); translate([0, 0, -5]) cylinder(d = 18, h = 6, center = true); }
}
