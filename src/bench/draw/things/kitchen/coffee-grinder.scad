// Coffee grinder
// also: coffee mill, hand grinder, box mill, bean grinder
// Beans go in the bowl at the top. Turn the crank and they are ground between steel teeth, and the powder falls into the little drawer.
place("desk");
width = 130;      // how wide the box is
height = 120;     // how high the box is
bowl = 110;       // how wide the bowl is
crank = 95;       // how long the crank is
drawer = 58;      // how high the drawer is
board = 9;        // how thick the wood is
w = width; b = board; top = height + 2*b; i = w - 2*b; brown = "#8a4f26"; gold = "#e0b23c"; B = bowl/2;
for (z = [0, height + b]) piece("top and bottom", "hardwood", "#5b3216") translate([0, 0, z + b/2]) hull() { cube([w + 24, w + 24, b - 3], center = true); cube([w + 18, w + 18, b], center = true); }
for (s = [-1, 1]) piece("side", "plywood", brown) translate([s*(w - b)/2, 0, b + height/2]) cube([b, w, height], center = true);
piece("back", "plywood", brown) translate([0, (w - b)/2, b + height/2]) cube([i, b, height], center = true);
piece("front", "plywood", brown) translate([0, -(w - b)/2, b + drawer + (height - drawer)/2]) cube([i, b, height - drawer], center = true);
slides([0, -1, 0], by = w*0.6) {
  piece("drawer", "plywood", "#e0b878") difference() { translate([-i/2 + 0.5, -w/2, b]) cube([i - 1, w - b - 4, drawer - 1]); translate([-i/2 + 5, -w/2 + b, b + 4]) cube([i - 10, w - 2*b - 12, drawer]); }
  piece("drawer knob", "bought", gold) translate([0, -w/2, b + drawer/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [5, 0], [4, 6], [10, 11], [10, 16], [5, 20], [0, 21]]);
}
piece("grinder", "bought", "#8d9194") translate([0, 0, top - b - 34]) cylinder(d1 = 34, d2 = 52, h = 34);
piece("brass bowl", "bought", gold) translate([0, 0, top]) rotate_extrude() polygon([[0, 0], [B*0.5, 0], [B*0.8, 14], [B, 40], [B + 4, 42], [B + 2, 45], [B - 3, 43], [B*0.75, 17], [B*0.46, 4], [0, 4]]);
piece("bridge", "bought", gold) translate([0, 0, top + 43]) difference() { cube([bowl + 4, 16, 5], center = true); cylinder(d = 10.5, h = 9, center = true); }
turns([0, 0, top], [0, 0, 1]) rotate(200) {
  piece("steel rod", "steel", "#b9bec5") translate([0, 0, top - b - 4]) cylinder(d = 10, h = b + 4 + 62);
  piece("crank", "steel", "#b9bec5") translate([0, 0, top + 58]) { linear_extrude(5) hull() { circle(d = 20); translate([crank*0.45, 0]) circle(d = 14); } hull() { translate([crank*0.45, 0, 2.5]) sphere(d = 11); translate([crank, 0, -16]) sphere(d = 11); } }
  piece("crank knob", "hardwood", "#c4222b") translate([crank, 0, top + 46]) rotate_extrude() polygon([[0, 0], [8, 0], [7, 6], [15, 18], [16, 28], [10, 38], [0, 41]]);
}
