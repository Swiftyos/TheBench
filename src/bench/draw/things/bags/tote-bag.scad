// Tote bag
// also: shopping bag, canvas tote, grocery bag, beach bag, shopper
// A roomy open bag of strong cloth, with two long handles that go over the shoulder.
place("hand");
width = 370;      // how wide it is
height = 390;     // how high the bag is
depth = 120;      // how deep it is, front to back
strap = 30;       // how wide the handles are
drop = 250;       // how far the handles reach above the bag
cloth = 3;        // how thick the canvas is
holds(8, "shopping", "bag");
a = width/2; b = depth/2; grip = width*0.21;
module loft(r, o = 0, e = 0.42, n = 72) { m = len(r); u = function(c) sign(c)*pow(abs(c), e);
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) [(r[j][1] + o)*u(cos(i*360/n)), (r[j][2] + o)*u(sin(i*360/n)), r[j][0]]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) [j*n + i, j*n + n + i, j*n + n + (i + 1)%n, j*n + (i + 1)%n]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
piece("bag", "canvas", "#efe3c8") difference() {
  loft([[0, a - 12, b - 10], [5, a - 4, b - 3], [14, a, b], [height*0.4, a + 5, b + 14], [height - 80, a, b], [height, a, b]]);
  loft([[cloth, a - 12, b - 10], [14, a, b], [height*0.4, a + 5, b + 14], [height - 80, a, b], [height + 1, a, b]], -cloth);
}
module arch(o) offset(o) hull() { translate([0, drop - grip]) circle(r = grip); translate([-grip, -200]) square([2*grip, 10]); }
for (s = [-1, 1]) piece("handle", "canvas", "#d1495b") translate([0, s*(b + cloth/2), height]) {
  rotate([90, 0, 0]) linear_extrude(cloth, center = true) for (x = [-1, 1]) translate([x*grip - strap/2, -75]) square([strap, 76]);
  rotate([-s*11, 0, 0]) rotate([90, 0, 0]) linear_extrude(cloth, center = true) difference() { arch(strap/2); arch(-strap/2); translate([-width, -300]) square([2*width, 300]); }
}
module heart(k) rotate([90, 0, 0]) linear_extrude(3) { for (x = [-1, 1]) translate([x*k*0.245, k*0.25]) circle(r = k*0.3); polygon([[-k*0.5, k*0.1], [k*0.5, k*0.1], [0, -k*0.52]]); polygon([[-k*0.3, k*0.2], [k*0.3, k*0.2], [0, k*0.42]]); }
piece("heart patch", "felt", "#d1495b") intersection() { translate([0, -b + cloth, height*0.45]) scale([1, 12, 1]) heart(width*0.36); loft([[0, a, b], [height*0.4, a + 5, b + 14], [height - 80, a, b]], 1.5); difference() { translate([-a, -depth*2, 0]) cube([width, depth*2, height]); loft([[0, a, b], [height*0.4, a + 5, b + 14], [height - 80, a, b]]); } }
