// Magnetic tool bar
// also: magnetic tool holder, magnet strip, magnetic knife strip, tool magnet rail
// A hardwood bar with strong magnets hidden just behind its face. Steel tools stick to it, and nothing shows what holds them.
place("wall");
width = 520;      // how wide the bar is
high = 60;        // how high the bar is
thick = 22;       // how thick the bar is
magnets = 9;      // how many magnets there are
magnet = 20;      // how big the magnets are
skin = 2;         // how thick the wood over the magnets is
holds(3, "steel tools", "bar");
z = 170; y = -thick; p = (width - 60)/max(1, magnets - 1);
module flat(x, t, up = 0) translate([x*width, y, z + up]) rotate([90, 0, 0]) linear_extrude(t) children();
piece("bar", "hardwood", "#a9713b") difference() {
  translate([0, 0, z]) rotate([90, 0, 0]) linear_extrude(thick) offset(10) square([width - 20, high - 20], center = true);
  for (i = [0 : magnets - 1]) translate([(i - (magnets - 1)/2)*p, 1, z]) rotate([90, 0, 0]) cylinder(d = magnet + 0.4, h = thick - skin + 1);
}
for (i = [0 : magnets - 1]) piece("magnet", "bought", "#c3cbd0") translate([(i - (magnets - 1)/2)*p, y + skin + 5, z]) rotate([90, 0, 0]) cylinder(d = magnet, h = 5);
piece("pliers", "bought", "#8a9196") flat(-0.36, 9) { offset(2) offset(-2) polygon([[-3, 60], [3, 60], [14, 20], [15, -14], [-15, -14], [-14, 20]]); }
for (s = [-1, 1]) piece("pliers grip", "bought", "#d1372f") flat(-0.36, 9) polygon([[s*2, -14], [s*15, -14], [s*26, -60], [s*20, -140], [s*10, -140], [s*14, -62]]);
piece("spanner", "bought", "#b8c1c6") flat(-0.14, 6) { difference() { translate([0, 24]) circle(d = 40); translate([-9, 26]) square([18, 30]); translate([0, 28]) circle(d = 18); } translate([-8, -118]) square([16, 128]); difference() { translate([0, -126]) circle(d = 36); translate([0, -126]) circle(d = 20); } }
piece("screwdriver blade", "bought", "#c3cbd0") flat(0.06, 7, -20) { translate([-3.5, -10]) square([7, 90]); translate([-5, 78]) square([10, 8]); }
piece("screwdriver handle", "bought", "#edae49") translate([0.06*width, y - 3.5, z - 30]) rotate([180, 0, 0]) { cylinder(d1 = 16, d2 = 26, h = 14); translate([0, 0, 14]) cylinder(d = 26, h = 66, $fn = 8); translate([0, 0, 80]) sphere(d = 23); }
piece("scissor blades", "bought", "#c3cbd0") flat(0.27, 5) { polygon([[-9, -20], [9, -20], [7, 40], [0, 98], [-7, 40]]); translate([0, -16]) circle(d = 20); }
for (s = [-1, 1]) piece("scissor grip", "bought", "#3a8fb7") flat(0.27, 9) difference() { union() { translate([s*20, -78]) scale([0.72, 1.1]) circle(d = 58); polygon([[s*0.5, -20], [s*10, -20], [s*24, -56], [s*6, -60]]); } translate([s*20, -78]) scale([0.72, 1.1]) circle(d = 36); }
piece("file", "bought", "#8a9196") flat(0.42, 5) polygon([[-9, -60], [9, -60], [9, 40], [4, 74], [-4, 74], [-9, 40]]);
piece("file handle", "bought", "#e07a3f") translate([0.42*width, y - 12, z - 60]) rotate([180, 0, 0]) rotate_extrude() polygon([[0, 0], [8, 0], [12, 20], [10, 50], [13, 80], [9, 92], [0, 94]]);
