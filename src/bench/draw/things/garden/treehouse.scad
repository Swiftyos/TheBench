// Treehouse
// also: tree house, tree fort, tree hut, treehouse platform, tree den
// A hut on a deck round a big tree. Four posts carry the weight, so the tree isn't hurt and still has room to grow.
place("ground");
deck = 2400;      // how wide the deck is
high = 1900;      // how high the deck is
wall = 1240;      // how high the walls of the hut are
pitch = 38;       // how steep the roof is, degrees
trunk = 420;      // how thick the tree is
rail = 800;       // how high the railing is
rungs = 6;        // how many steps the ladder has
holds(40, "a child", "deck board");
h = deck/2; st = 47; ply = 12; tx = deck*0.27; ty = deck*0.2; r = trunk/2 + 45; jz = high - 22 - 100; bz = jz - 150; hw = deck*0.49; hd = deck*0.7; z1 = high + wall; tp = tan(pitch); xi = hw/2 - st; xe = hw/2 + 90; gx = h - 640; n = floor(deck/125); bw = deck/n; f = "#8a6a45"; c = "#d9a566";
function U(x) = z1 + (xi - x)*tp;
function T(x) = U(x) + st/cos(pitch);
module flat(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module run(a, b) { v = b - a; l = norm(v); k = floor(l/180); translate([a[0], a[1], high]) rotate(atan2(v[1], v[0])) { piece("hand rail", "wood", f) translate([l/2, 0, rail - 23.5]) cube([l, 75, 47], center = true); for (i = [1 : k]) piece("baluster", "wood", c) translate([i*l/(k + 1), 0, (rail - 47)/2]) cube([47, 47, rail - 47], center = true); } }
for (x = [-1, 1], y = [-1, 1]) translate([x*(h - 60), y*(h - bw), 0]) { piece("post", "wood", f) translate([0, 0, 4 + (bz - 4)/2]) cube([100, 100, bz - 4], center = true);
  piece("post spike", "bought", "#3a3d40") difference() { translate([0, 0, 75]) cube([106, 106, 150], center = true); translate([0, 0, 504]) cube([100, 100, 1000], center = true); }
  piece("brace", "wood", f) flat(47) polygon([[-x*50, bz - 560], [-x*50, bz - 460], [-x*510, bz], [-x*610, bz]]); }
for (s = [-1, 1]) piece("beam", "wood", f) translate([0, s*(h - bw), bz + 75]) cube([deck, 75, 150], center = true);
for (x = [-h + 23.5, -h*0.66, -h*0.33, 0, tx - r - 23.5, tx + r + 23.5, h - 23.5]) piece("joist", "wood", f) translate([x, 0, jz + 50]) cube([47, deck, 100], center = true);
for (s = [-1, 1]) { e = ty + s*(r + 47); piece("trimmer", "wood", f) translate([tx, e - s*23.5, jz + 50]) cube([2*r, 47, 100], center = true); piece("short joist", "wood", f) translate([tx, (e + s*h)/2, jz + 50]) cube([47, abs(s*h - e), 100], center = true); }
for (i = [0 : n - 1]) { y = -h + bw*(i + 0.5); for (e = abs(y - ty) < r + bw/2 ? [[-h, tx - r], [tx + r, h]] : [[-h, h]]) piece("deck board", "wood", "#c08a50") translate([(e[0] + e[1])/2, y, high - 11]) cube([e[1] - e[0], bw - 5, 22], center = true); }
for (s = [-1, 1]) { piece("rubber pad", "rubber", "#2b2d30") translate([tx + s*(trunk/2 + 15), ty, jz + 50]) cube([60, 90, 80], center = true); piece("rim board", "wood", f) translate([0, s*(h + 11), jz + 50]) cube([deck, 22, 100], center = true); }
module crown(t) for (b = [[0, 0, 350, 2000], [850, 250, -50, 1300], [-450, 650, 0, 1300], [-250, -800, 0, 1250], [450, -500, 750, 1200]]) translate([b[0], b[1], b[2]]) sphere(d = b[3] - t, $fn = 10);
piece("tree trunk", "bought", "#7a5a3c") translate([tx, ty, 0]) { cylinder(d1 = trunk*1.35, d2 = trunk, h = 600); translate([0, 0, 590]) cylinder(d1 = trunk, d2 = trunk*0.7, h = z1 + 500); for (a = [10, 130, 250]) translate([0, 0, z1]) rotate(a) rotate([0, 40, 0]) cylinder(d1 = 190, d2 = 90, h = 1300); }
piece("leaves of the tree", "bought", "#5f9a48") translate([tx, ty, z1 + 1150]) difference() { crown(0); crown(120); }
translate([hw/2 - h, h - hd/2, 0]) {
  for (s = [-1, 1]) { for (y = [-1, 1]) piece("corner post", "wood", f) translate([s*(hw - st)/2, y*(hd - st)/2, high + (wall - st)/2]) cube([st, st, wall - st], center = true);
    piece("side plate", "wood", f) translate([s*(hw - st)/2, 0, z1 - st/2]) cube([st, hd, st], center = true); piece("end plate", "wood", f) translate([0, s*(hd - st)/2, z1 - st/2]) cube([hw - 2*st, st, st], center = true);
    for (y = [-1, 0, 1]) piece("rafter", "wood", f) translate([0, y*(hd - st)/2, 0]) flat(st) polygon([[s*11, U(11)], [s*xi, z1], [s*hw/2, z1], [s*hw/2, U(hw/2)], [s*xe, U(xe)], [s*xe, T(xe)], [s*11, T(11)]]);
    piece("side sheet", "plywood", c) translate([s*(hw + ply)/2, 0, high]) rotate([90, 0, 90]) linear_extrude(ply, center = true) difference() { translate([-hd/2, 0]) square([hd, U(hw/2 + ply) - high - 2]); translate([0, wall*0.56]) circle(d = 420); }
    piece("roof sheet", "plywood", "#4f8a5b") translate([0, 0, T(0)]) rotate([0, s*pitch, 0]) translate([s*xe/cos(pitch)/2, 0, 6]) cube([xe/cos(pitch), hd + 220, 12], center = true);
    piece(s < 0 ? "front sheet" : "back sheet", "plywood", c) translate([0, s*(hd + ply)/2, 0]) flat(ply) difference() { polygon([[-hw/2 - ply, high], [hw/2 + ply, high], [hw/2 + ply, T(hw/2 + ply)], [0, T(0)], [-hw/2 - ply, T(hw/2 + ply)]]); if (s < 0) { translate([-250, high - 1]) square([500, wall*0.7]); translate([0, high + wall*0.7 - 2]) circle(d = 500); } else translate([0, high + wall*0.56]) circle(d = 420); } }
  piece("ridge board", "wood", f) translate([-11, -hd/2, U(11)]) cube([22, hd, T(11) - U(11)]);
}
for (p = [[-h + 35, -h + 35], [gx, -h + 35], [h - 35, -h + 35], [h - 35, h - 35], [hw - h + 50, h - 35]]) piece("rail post", "wood", f) translate([p[0], p[1], high + rail/2 + 20]) cube([75, 75, rail + 40], center = true);
run([-h + 70, -h + 35], [gx - 35, -h + 35]); run([-h + 35, -h + 70], [-h + 35, h - hd - ply]); run([h - 35, -h + 70], [h - 35, h - 70]); run([hw - h + 85, h - 35], [h - 70, h - 35]);
for (s = [-1, 1]) piece("ladder side", "wood", c) translate([(gx + h - 35)/2 + s*240, 0, 0]) rotate([90, 0, 90]) linear_extrude(47, center = true) polygon([[-h - 590, 0], [-h - 490, 0], [-h - 22, high - 130], [-h - 22, high - 22], [-h - 70, high - 22]]);
for (i = [1 : rungs]) piece("step", "wood", "#e2c08d") translate([(gx + h - 35)/2, -h - 540 + 463*i/(rungs + 0.7), high*i/(rungs + 0.7)]) cube([433, 100, 22], center = true);
