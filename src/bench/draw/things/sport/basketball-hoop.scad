// Basketball hoop
// also: basketball net, basketball backboard, basket ball stand, basketball goal
// A strong post with two arms holds the board out over the court, so you don't run into the post. A steel ring carries the net.
place("ground");
rim = 3050;       // how high the ring is, 3050 for grown-ups
board_w = 1200;   // how wide the board is
board_h = 800;    // how high the board is
reach = 650;      // how far the board stands in front of the post
ring = 450;       // how wide the ring is
post = 100;       // how thick the post is
cords = 12;       // how many cords the net has
zb = rim - 150; yb = -reach; top = zb + board_h*0.72; low = zb + board_h*0.25; r = ring/2; yr = yb - 18 - 150 - r; f = "#7a5a3c";
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 6); }
piece("concrete foot", "concrete", "#b8b8b0") difference() { translate([0, 0, 60]) linear_extrude(120, center = true) offset(60) square(330, center = true); translate([0, 0, 20 + 100]) cube([post, post, 200], center = true); }
piece("post", "wood", f) translate([0, 0, 20 + (top + 60)/2]) cube([post, post, top + 60], center = true);
for (s = [-1, 1]) translate([s*(post/2 + 23.5), 0, 0]) { for (z = [low, top - 50]) piece("arm", "wood", "#c08a50") translate([0, (yb + 47 + post/2)/2, z]) cube([47, reach - 47 + post/2, 100], center = true);
  piece("brace", "wood", "#c08a50") side(47) polygon([[post/2 - 100, low - 600], [post/2, low - 700], [post/2, low - 560], [yb + 230, low - 50], [yb + 100, low - 50]]); }
for (z = [low, top - 50]) piece("board rail", "wood", "#c08a50") translate([0, yb + 23.5, z]) cube([board_w - 200, 47, 100], center = true);
piece("backboard", "plywood", "#f7f7f2") translate([0, yb - 9, zb + board_h/2]) cube([board_w, 18, board_h], center = true);
module line_box(w, h, t) translate([0, yb - 18, 0]) rotate([90, 0, 0]) linear_extrude(1) difference() { square([w, h], center = true); square([w - 2*t, h - 2*t], center = true); }
piece("red square", "paper", "#d9412f") translate([0, 0, rim + 235]) line_box(590, 450, 50);
piece("edge line", "paper", "#d9412f") translate([0, 0, zb + board_h/2]) line_box(board_w - 4, board_h - 4, 40);
piece("ring", "steel", "#e4672e") { translate([0, yr, rim]) rotate_extrude($fn = 40) translate([r, 0]) circle(d = 16); translate([0, yb - 21, rim - 20]) cube([150, 6, 130], center = true); for (s = [-1, 1]) line([s*55, yb - 20, rim], [s*70, yr + r*0.94, rim], 14); line([0, yb - 20, rim - 75], [0, yr + r - 4, rim - 4], 12); }
piece("net", "rope", "#fafaf5") translate([0, yr, 0]) for (i = [0 : cords - 1], s = [-1, 1]) { w = 360/cords; for (k = [0 : 2]) { r1 = r*[0.99, 0.74, 0.6, 0.56][k]; r2 = r*[0.99, 0.74, 0.6, 0.56][k + 1]; z1 = rim - 6 - k*140; a1 = i*w + s*k*w/2; a2 = a1 + s*w/2; line([r1*cos(a1), r1*sin(a1), z1], [r2*cos(a2), r2*sin(a2), z1 - 140], 6); } }
