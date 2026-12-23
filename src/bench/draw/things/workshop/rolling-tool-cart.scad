// Rolling tool cart
// also: tool trolley, mechanic's cart, tool chest on wheels, roller cabinet, drawer cart
// A steel cart with drawers that follows you round the workshop. The tray on top keeps what you're using from rolling off, and two wheels have brakes.
place("floor");
width = 680;      // how wide it is
depth = 440;      // how deep it is
height = 900;     // how high it is
drawers = 5;      // how many drawers there are
sheet = 1.5;      // how thick the steel is
wheel = 100;      // how big the wheels are
holds(40, "tools and parts", "top tray");
red = "#c9302c"; dark = "#26292d"; steel = "#c3c8cd"; zb = wheel + 28; rim = 40; bh = height - rim - zb; g = 5; iw = width - 60; tall = [for (i = [0 : drawers - 1]) 1 + 0.32*i]; function sum(n) = n <= 0 ? 0 : tall[n - 1] + sum(n - 1); unit = (bh - 2*sheet - 24 - g*(drawers + 1))/sum(drawers);
module block(x, y, z) cube([x, y, z], center = true);
piece("cabinet", "steel", red) translate([0, 0, zb + bh/2]) difference() { block(width, depth, bh); translate([0, -20, 0]) block(width - 2*sheet, depth, bh - 2*sheet); }
for (s = [-1, 1]) piece("front post", "steel", red) translate([s*(width/2 - sheet - 13), -depth/2 + 12, zb + bh/2]) difference() { block(26, 24, bh - 2*sheet); translate([s*3, 3, 0]) block(26, 24, bh); }
piece("top tray", "steel", dark) translate([0, 0, height - rim/2]) { block(width + 16, depth + 16, rim); fillet(16, "upright"); shell(2, open = "top"); }
piece("mat", "rubber", "#4a5058") translate([0, 0, height - rim + 2]) linear_extrude(3) offset(10) square([width - 24, depth - 24], center = true);
for (i = [0 : drawers - 1]) { h = tall[i]*unit; z = zb + bh - sheet - 12 - g - (sum(i) + tall[i]/2)*unit - i*g;
  slides([0, -1, 0], by = depth*0.75) {
    piece("drawer front", "steel", red) translate([0, -depth/2 - 9, z]) { block(width - 8, 18, h); fillet(5, "front"); shell(1.5, open = "back"); }
    piece("drawer", "steel", steel) translate([0, -20, z]) { block(iw - 26, depth - 40, h - 16); shell(1.5, open = "top"); }
    piece("drawer handle", "aluminium", steel) translate([0, -depth/2 - 18, z + h/2 - 14]) rotate([90, 0, 90]) linear_extrude(width - 60, center = true) polygon([[0, 8], [-16, 8], [-19, 0], [-19, -9], [-16, -9], [-15, 4], [0, 4]]);
  }
  for (s = [-1, 1]) piece("drawer runner", "bought", steel) translate([s*(iw/2 - 6.5), 0, z]) block(12.5, depth - 40, 30);
}
for (s = [-1, 1]) piece("side rail", "steel", red) translate([s*(width/2 - sheet - 13.5), 0, zb + bh/2]) block(26, 3, bh - 2*sheet);
piece("push handle", "steel", steel) translate([width/2, 0, height - rim - 60]) sweep([[0, -depth/2 + 60, 0], [55, -depth/2 + 60, 0], [55, depth/2 - 60, 0], [0, depth/2 - 60, 0]], d = 25, bend = 30);
for (x = [-1, 1], y = [-1, 1]) translate([x*(width/2 - 52), y*(depth/2 - 52), 0]) turns([0, 0, 0], [0, 0, 1]) {
  piece("caster fork", "bought", steel) { translate([0, 0, zb - 5]) block(84, 76, 10); translate([0, 0, zb - 14]) cylinder(d = 50, h = 10); for (s = [-1, 1]) hull() { translate([s*19, 26, wheel/2]) rotate([0, 90, 0]) cylinder(d = 26, h = 3, center = true); translate([s*19, 0, zb - 12]) block(3, 44, 4); } }
  turns([0, 26, wheel/2], [1, 0, 0]) piece("caster wheel", "bought", dark) translate([0, 26, wheel/2]) rotate([0, 90, 0]) cylinder(d = wheel, h = 32, center = true);
  if (y < 0) piece("brake", "bought", red) translate([0, -4, wheel + 8]) rotate([-24, 0, 0]) block(26, 44, 6);
}
