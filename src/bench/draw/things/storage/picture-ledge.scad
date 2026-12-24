// Picture ledge
// also: picture shelf, photo ledge, picture rail shelf, book ledge, art ledge
// A narrow shelf with a lip along its front. Framed pictures lean on the wall behind it, and you can swap them without new holes.
place("wall");
width = 900;      // how wide it is
depth = 110;      // how deep it is
lip = 45;         // how high the lip is
back = 70;        // how high the back is
board = 18;       // how thick the boards are
pictures = 3;     // how many pictures there are
holds(6, "framed pictures", "shelf");
lean = 5; in = width - 30; sizes = [[250, 330], [310, 230], [200, 270], [230, 230]]; sky = ["#f6c89f", "#a9d3df", "#f3e3b3", "#d7c6e6"]; hill = ["#c8553d", "#3f7f5c", "#e09a3f", "#5b6ca6"]; cols = ["#2b2f33", "#e2b877", "#f1ece0", "#8f5a30"];
piece("shelf", "wood", "#e8dcc3") translate([0, -board - (depth - board)/2, board/2]) cube([width, depth - board, board], center = true);
piece("back", "wood", "#e8dcc3") translate([0, -board/2, back/2]) cube([width, board, back], center = true);
piece("lip", "wood", "#e8dcc3") translate([0, -depth - board/2, lip/2]) cube([width, board, lip], center = true);
for (i = [0 : pictures - 1]) { w = sizes[i % 4][0]; h = sizes[i % 4][1]; translate([(i - (pictures - 1)/2)*in/pictures*1.02, -board - h*sin(lean) - 26, board]) rotate([-lean, 0, 0]) {
  piece("loose picture frame", "wood", cols[i % 4]) translate([0, 0, h/2]) rotate([90, 0, 0]) difference() { linear_extrude(18) square([w, h], center = true); translate([0, 0, 6]) linear_extrude(20) square([w - 36, h - 36], center = true); translate([0, 0, -1]) linear_extrude(20) square([w - 50, h - 50], center = true); }
  piece("picture", "card", sky[i % 4]) translate([0, -8.5, h/2]) cube([w - 36, 5, h - 36], center = true);
  piece("painted hills", "paper", hill[i % 4]) translate([0, -11, h/2]) rotate([90, 0, 0]) linear_extrude(1) intersection() { square([w - 36, h - 36], center = true); union() { translate([-w*0.24, -h*0.52]) circle(d = w*0.8); translate([w*0.26, -h*0.62]) circle(d = w*0.95); } }
  piece("painted sun", "paper", "#fff6df") translate([w*0.16, -11, h*0.66]) rotate([90, 0, 0]) cylinder(d = w*0.17, h = 1);
} }
