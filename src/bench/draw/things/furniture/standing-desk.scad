// Standing desk
// also: sit stand desk, height adjustable desk, crank desk, stand up desk
// A desk that goes up and down: turning the crank drives a rod to a gearbox in each leg, and those push the inner tubes out.
place("floor");
width = 1400;     // how wide the top is
depth = 700;      // how deep the top is
height = 1000;    // how high the top is now
top = 27;         // how thick the top is
tube = 80;        // how thick the legs are
foot = 620;       // how long the feet are
holds(45, "a computer and two screens", "top");
lx = width/2 - 240; under = height - top; beam = 40; outer = 560; box = 62; by = 40;
module bar(w, d, h, t = 3) difference() { cube([w, d, h], center = true); cube([w - 2*t, d - 2*t, h + 2], center = true); }
for (s = [-1, 1]) {
  piece("foot", "steel", "#2b2e33") translate([s*lx, 0, 12]) rotate([90, 0, 90]) linear_extrude(70, center = true) polygon([[-foot/2, 0], [foot/2, 0], [foot/2, 12], [tube, 26], [-tube, 26], [-foot/2, 12]]);
  for (y = [-1, 1]) piece("levelling foot", "rubber", "#17181b") translate([s*lx, y*(foot/2 - 35), 0]) cylinder(d = 40, h = 12);
  piece("outer tube", "steel", "#2b2e33") translate([s*lx, 0, 38 + outer/2]) bar(tube, tube*0.75, outer);
}
slides([0, 0, 1], by = 250) {
  piece("top", "wood", "#d9a866") translate([0, 0, under]) difference() { linear_extrude(top) offset(40) square([width - 80, depth - 80], center = true); translate([0, depth/2 - 60, -1]) cylinder(d = 60, h = top + 2); }
  for (s = [-1, 1]) piece("inner tube", "steel", "#c9ccd0") translate([s*lx, 0, (under - beam + 200)/2]) bar(tube - 8, tube*0.75 - 8, under - beam - 200);
  for (s = [-1, 1]) piece("cross beam", "steel", "#2b2e33") translate([0, s*(depth*0.24), under - beam/2]) bar(2*lx + 260, 30, beam, 2);
  for (s = [-1, 1]) piece("top bracket", "steel", "#2b2e33") translate([s*lx, 0, under - beam/2]) difference() { cube([tube + 20, depth*0.48 - 30, beam], center = true); translate([0, 0, 3]) cube([tube + 14, depth*0.48 - 36, beam], center = true); }
  for (s = [-1, 1]) piece("gearbox", "bought", "#d5472f") translate([s*(lx - tube/2 - 10 - box/2), 0, under - beam - 0]) cube([box, box, 2*beam], center = true);
  turns([0, 0, under - beam - 18], [1, 0, 0]) piece("drive rod", "steel", "#c9ccd0") translate([0, 0, under - beam - 18]) rotate([0, 90, 0]) cylinder(d = 10, h = 2*(lx - tube/2 - 10 - box) + 24, center = true, $fn = 6);
  turns([lx - tube/2 - 10 - box/2, 0, under - beam - 18], [0, 1, 0]) translate([lx - tube/2 - 10 - box/2, 0, under - beam - 18]) {
    piece("crank shaft", "steel", "#c9ccd0") translate([0, -box/2 + 6, 0]) rotate([90, 0, 0]) cylinder(d = 12, h = depth/2 - box/2 + 24);
    piece("crank arm", "steel", "#2b2e33") translate([0, -depth/2 - 6, 0]) rotate([90, 0, 0]) linear_extrude(8) hull() { circle(d = 28); translate([0, -110]) circle(d = 24); }
    piece("crank knob", "hardwood", "#d5472f") translate([0, -depth/2 - 14, -110]) rotate([90, 0, 0]) { cylinder(d = 14, h = 6); translate([0, 0, 6]) cylinder(d1 = 24, d2 = 30, h = 60); }
  }
}
