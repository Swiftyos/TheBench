// Tripod
// also: camera tripod, telescope stand, three-legged stand, video tripod, laser level stand
// Three legs that slide in and out hold a camera still. The head turns round and tips up and down, and a knob locks it.
place("floor");
height = 1160;    // how high the top of the legs is
reach = 440;      // how far the feet stand out
leg = 30;         // how thick the top of each leg is
column = 220;     // how far the middle post is raised
handle = 250;     // how long the handle is
r0 = 46; lean = atan((reach - r0)/height); L = height/cos(lean); H = height; mid = leg - 5; low = leg - 10; zb = H*0.66; zh = H + 24 + column;
module tube(d, t, a, b) translate([0, 0, a]) difference() { cylinder(d = d, h = b - a); translate([0, 0, -1]) cylinder(d = d - 2*t, h = b - a + 2); }
for (a = [30 : 120 : 270]) rotate(a) {
  opens([r0, 0, H], [0, 1, 0], by = lean) translate([r0, 0, H]) rotate([0, 180 - lean, 0]) {
    piece("top leg tube", "aluminium", "#3a3f47") tube(leg, 2, 0, L*0.42);
    piece("middle leg tube", "aluminium", "#c3c8cc") tube(mid, 1.5, L*0.32, L*0.73);
    piece("bottom leg tube", "aluminium", "#c3c8cc") tube(low, 1.5, L*0.63, L - 24);
    for (q = [[0.42, leg], [0.73, mid]]) piece("leg clamp", "bought", "#ff7a3d") translate([0, 0, L*q[0]]) difference() { union() { translate([0, 0, -20]) cylinder(d = q[1] + 10, h = 34); translate([q[1]/2 + 6, 0, -3]) cube([13, 18, 34], center = true); } translate([0, 0, -30]) cylinder(d = q[1], h = 30); translate([0, 0, -1]) cylinder(d = q[1] - 5, h = 30); }
    piece("foot", "rubber", "#26282c") translate([0, 0, L - 26]) { cylinder(d1 = low + 8, d2 = low + 12, h = 20); translate([0, 0, 17]) sphere(d = low + 8); }
  }
  piece("brace", "aluminium", "#3a3f47") hull() { translate([20, 0, zb]) rotate([90, 0, 0]) cylinder(d = 12, h = 10, center = true); translate([r0 + (H - zb + 70)*tan(lean) - leg/2, 0, zb - 70]) rotate([90, 0, 0]) cylinder(d = 12, h = 10, center = true); }
}
piece("shoulder", "bought", "#26282c") difference() { union() { translate([0, 0, H - 14]) cylinder(d = 66, h = 40); for (a = [30 : 120 : 270]) rotate(a) hull() { translate([20, 0, H + 4]) cube([10, 38, 34], center = true); translate([r0, 0, H + 4]) rotate([90, 0, 0]) cylinder(d = 34, h = 38, center = true); } } translate([0, 0, H - 40]) cylinder(d = 25, h = 90); }
piece("brace ring", "bought", "#26282c") difference() { translate([0, 0, zb - 14]) cylinder(d = 50, h = 28); translate([0, 0, zb - 40]) cylinder(d = 25, h = 90); }
piece("middle post", "aluminium", "#c3c8cc") tube(25, 1.5, zb - 60, zh);
piece("post clamp", "bought", "#ff7a3d") { difference() { translate([0, 0, H + 26]) cylinder(d = 42, h = 24); translate([0, 0, H]) cylinder(d = 25, h = 90); } translate([0, -20, H + 38]) rotate([90, 0, 0]) { cylinder(d = 10, h = 12); translate([0, 0, 10]) cylinder(d = 26, h = 10); } }
turns([0, 0, 0], [0, 0, 1]) { piece("head", "bought", "#26282c") translate([0, 0, zh]) { cylinder(d = 58, h = 26); translate([0, 0, 52]) cube([38, 52, 54], center = true); translate([0, 0, 82]) cube([64, 70, 10], center = true); translate([18, 0, 56]) rotate([0, 90, 0]) cylinder(d = 22, h = 16); }
  piece("head knob", "bought", "#ff7a3d") translate([34, 0, zh + 56]) rotate([0, 90, 0]) cylinder(d = 32, h = 14);
  piece("camera plate", "printed plastic", "#4a4f57") translate([0, 0, zh + 90]) cube([56, 62, 6], center = true);
  piece("handle", "aluminium", "#c3c8cc") translate([0, 24, zh + 50]) rotate([-116, 0, 0]) cylinder(d = 12, h = handle);
  piece("handle grip", "rubber", "#26282c") translate([0, 24, zh + 50]) rotate([-116, 0, 0]) translate([0, 0, handle - 90]) cylinder(d = 26, h = 110); }
holds(2.5, "camera", "camera plate");
