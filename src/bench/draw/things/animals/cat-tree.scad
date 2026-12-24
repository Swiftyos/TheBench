// Cat tree
// also: cat tower, cat condo, climbing tree for cats, cat furniture
// Posts wound with rope to scratch, a small house to hide in, and soft platforms to climb to. The wide heavy base keeps it from tipping.
place("floor");
width = 600;      // how wide the base is
depth = 480;      // how deep the base is
house = 320;      // how high the little house is
low = 620;        // how high the middle platform is
top = 1080;       // how high the top platform is
post = 50;        // how thick the posts are inside the rope
board = 18;       // how thick the boards are
rope = 8;         // how thick the rope is
c = "#b9a58a"; soft = "#e8dfd0"; hw = width*0.6; hd = depth*0.8; hx = -width/2 + hw/2 + 20; p1 = [width/2 - 90, -depth*0.22]; p2 = [width/2 - 90, depth*0.24];
module wound(h) { n = round(h/rope/1.6); rotate_extrude() polygon(concat([[post/2, 0]], [for (i = [0 : 2*n]) [post/2 + (i % 2 == 0 ? rope*0.62 : rope), i*h/2/n]], [[post/2, h]])); }
module column(p, a, b) translate([p[0], p[1], a]) { piece("post", "PVC pipe", "#d9d6cc") difference() { cylinder(d = post, h = b - a); translate([0, 0, -1]) cylinder(d = post - 4, h = b); } piece("rope", "rope", "#d8b987") wound(b - a); }
module deck(p, z, w, d, r) translate([p[0], p[1], z]) { piece("platform", "plywood", c) linear_extrude(board) offset(r) square([w - 2*r, d - 2*r], center = true); piece("carpet", "felt", soft) translate([0, 0, board]) linear_extrude(4) offset(r - 3) square([w - 2*r, d - 2*r], center = true); }
deck([0, 0], 0, width, depth, 40);
translate([hx, 0, board + 4]) { for (s = [-1, 1]) piece("house side", "plywood", c) translate([s*(hw - 12)/2, 0, house/2]) cube([12, hd, house], center = true);
  piece("house back", "plywood", c) translate([0, hd/2 - 6, house/2]) cube([hw - 24, 12, house], center = true);
  piece("house front", "plywood", "#7a9e9f") translate([0, -hd/2 + 6, 0]) rotate([90, 0, 0]) linear_extrude(12, center = true) difference() { translate([-hw/2 + 12, 0]) square([hw - 24, house]); translate([0, house*0.46]) circle(d = house*0.62); }
  piece("cushion", "foam", "#e4a93c") translate([0, 0, 0]) linear_extrude(30) offset(20) square([hw - 90, hd - 90], center = true); }
deck([hx, 0], board + 4 + house, hw + 30, hd + 30, 30);
column([hx - 20, 0], 2*board + 8 + house, low); column(p1, board + 4, low); column(p2, board + 4, top);
piece("middle platform", "plywood", c) translate([0, 0, low]) linear_extrude(board) difference() { offset(40) square([width - 90, depth*0.8 - 80], center = true); translate(p2) circle(d = post + 2*rope); }
piece("carpet", "felt", soft) translate([0, 0, low + board]) linear_extrude(4) difference() { offset(37) square([width - 90, depth*0.8 - 80], center = true); translate(p2) circle(d = post + 2*rope); }
translate([p2[0] - 70, p2[1] - 40, top]) { piece("top platform", "plywood", c) cylinder(d = 380, h = board); piece("soft nest", "foam", "#7a9e9f") translate([0, 0, board]) rotate_extrude() polygon([[0, 0], [185, 0], [200, 40], [190, 80], [165, 84], [148, 44], [130, 22], [0, 20]]); }
translate([p2[0] - 200, p2[1] - 110, top]) { piece("cord", "rope", "#f4efe2") translate([0, 0, -230]) cylinder(d = 4, h = 230); piece("ball", "felt", "#d9534f") translate([0, 0, -250]) sphere(d = 60, $fn = 20); }
