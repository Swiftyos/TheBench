// Electromagnet
// also: electro magnet, nail magnet, battery magnet, switchable magnet, coil magnet
// A coil of copper wire turns an iron bolt into a magnet while the current runs. Switch it on and it picks up nails. Switch it off and they drop.
place("desk");
width = 250;      // how wide the board is
deep = 150;       // how deep the board is
high = 230;       // how high the arm is
bolt = 126;       // how long the bolt is
core = 12;        // how thick the bolt is
rings = 22;       // how many turns of wire one layer has
wire = 3;         // how thick the wire is
wood = "#d8b27a"; steel = "#aab0b6"; red = "#d5382c"; dark = "#26282c"; copper = "#c8702a"; xm = width*0.1; ym = 12; za = high - 27; coil = rings*wire; zc = za - 5 - coil; tip = high - bolt;
piece("board", "wood", wood) { translate([-width/2, -deep/2, 0]) cube([width, deep, 18]); fillet(12, "upright"); }
piece("post", "wood", "#2f7fc4") translate([-width*0.32, ym, (za + 18)/2]) cube([44, 44, za - 18], center = true);
piece("arm", "wood", "#2f7fc4") translate([(xm + 30 - width*0.32 - 22)/2, ym, za + 13.5]) cube([xm + 52 + width*0.32, 44, 27], center = true);
translate([xm, ym, 0]) {
  piece("iron bolt", "steel", steel) { translate([0, 0, tip]) cylinder(d = core, h = bolt + 2); translate([0, 0, high]) cylinder(d = core*1.9, h = core*0.7, $fn = 6); }
  piece("coil", "copper", copper) translate([0, 0, zc]) rotate_extrude() polygon(concat([[core/2, 0]], [for (i = [0 : rings - 1], p = [[1.1, 0.02], [1.75, 0.2], [2, 0.5], [1.75, 0.8]]) [core/2 + wire*p[0], wire*(i + p[1])]], [[core/2 + wire*1.1, coil], [core/2, coil]]));
  for (z = [zc - 3, zc + coil]) piece("coil end", "printed plastic", dark) translate([0, 0, z]) linear_extrude(3) difference() { circle(d = core + wire*7); circle(d = core); }
  for (a = [0 : 60 : 300]) piece("nail", "bought", "#8d9298") rotate(a) translate([core*0.3, 0, tip]) rotate([0, 170 - (a % 120)/12, 0]) { translate([0, 0, 0.4]) cylinder(d = 2.6, h = 44 + (a % 180)/12); cylinder(d = 6, h = 1.4); }
}
for (i = [0 : 2]) piece("nail", "bought", "#8d9298") translate([xm - 34 + i*22, -deep*0.3 - i*7, 21]) rotate([90, 0, 70 - i*35]) { cylinder(d = 2.6, h = 46); cylinder(d = 6, h = 1.4); }
piece("battery box", "bought", dark) translate([width*0.36, deep*0.16, 26]) cube([31, 72, 16], center = true);
piece("switch", "bought", red) translate([width*0.36, -deep*0.28, 18]) { translate([0, 0, 6]) cube([30, 22, 12], center = true); translate([0, 0, 11]) rotate([25, 0, 0]) cylinder(d = 7, h = 20); }
piece("red wire", "bought", red) sweep([[width*0.36, deep*0.16 - 36, 24], [width*0.36, deep*0.02, 20], [width*0.36, -deep*0.28 + 11, 23]], d = 3);
piece("black wire", "bought", "#33373d") sweep([[xm + core/2 + wire, ym + 4, za - 8], [xm + 34, ym + 14, za - 20], [width*0.3, deep*0.3, 90], [width*0.36, deep*0.16 + 34, 28]], d = 3, smooth = true);
piece("red wire", "bought", red) sweep([[xm + core/2 + wire, ym - 4, zc + 3], [xm + 30, ym - 14, zc - 6], [width*0.3, -deep*0.22, 60], [width*0.36 - 6, -deep*0.28 + 4, 29]], d = 3, smooth = true);
