// Gear
// also: gears, cog, cogwheel, gear wheel, spur gear, pair of gears, gear train
// Two gears that mesh, on pins in a board. Turn the small one by its handle, and the big one goes round more slowly.
place("desk");
big_gear = 36;    // how many teeth the big gear has
small_gear = 16;  // how many teeth the small gear has
tooth = 3;        // how big the teeth are
thick = 12;       // how thick the gears are
bore = 8;         // how big the holes in the middle are
spokes = 5;       // how many spokes there are
b = 12; R1 = big_gear*tooth/2; R2 = small_gear*tooth/2; gap = R1 + R2 + 0.2; xb = (R1 - R2 - gap)/2; z = b + 1.5; hub = bore/2 + 8; rim = R1 - 3.2*tooth; in = R2 - 1.25*tooth; hr = (in + bore/2 + 3.6)/2; hd = in - bore/2 - 4.2;
function inv(r, rb) = r <= rb ? 0 : tan(acos(rb/r))*57.2958 - acos(rb/r);
module cog(n) { rp = n*tooth/2; rb = rp*cos(20); ri = rp - 1.25*tooth; rs = [ri, max(ri + 0.05, rb), rp - tooth*0.2, rp + tooth*0.45, rp + tooth];
  polygon([for (i = [0 : n - 1], k = [0 : 9]) let (r = rs[k < 5 ? k : 9 - k], a = i*360/n + (k < 5 ? -1 : 1)*(90/n - 6/rp + inv(rp, rb) - inv(r, rb))) [r*cos(a), r*sin(a)]]); }
module pin(x) { piece("washer", "bought", "#c3cbd0") translate([x, 0, b]) linear_extrude(1.5) difference() { circle(d = bore + 9); circle(d = bore + 0.4); }
  piece("axle pin", "bought", "#c3cbd0") translate([x, 0, 0]) { cylinder(d = bore, h = z + thick + 0.6); translate([0, 0, z + thick + 0.5]) cylinder(d1 = bore + 6, d2 = bore + 4, h = 3.5); } }
piece("base", "plywood", "#e2c08d") linear_extrude(b) hull() { translate([xb, 0]) circle(r = R1 + tooth + 8); translate([xb + gap, 0]) circle(r = R2 + tooth + 8); }
pin(xb); pin(xb + gap);
turns([xb, 0, 0], [0, 0, 1]) piece("big gear", "printed plastic", "#e07a3f") translate([xb, 0, z]) difference() {
  union() { linear_extrude(thick) difference() { cog(big_gear); circle(r = rim); } linear_extrude(thick) circle(r = hub); linear_extrude(thick*0.55) difference() { circle(r = rim + 0.5); offset(3) offset(-3) difference() { circle(r = rim); circle(r = hub); for (i = [0 : spokes - 1]) rotate(i*360/spokes) translate([0, -tooth*1.6]) square([R1, tooth*3.2]); } } }
  translate([0, 0, -1]) cylinder(d = bore + 0.3, h = thick + 2);
}
turns([xb + gap, 0, 0], [0, 0, 1]) translate([xb + gap, 0, z]) {
  piece("small gear", "printed plastic", "#3f8f9c") linear_extrude(thick) difference() { rotate(small_gear % 2 == 0 ? 180/small_gear : 0) cog(small_gear); circle(d = bore + 0.3); }
  piece("handle", "hardwood", "#f2c230") translate([0, -hr, thick]) rotate_extrude() polygon([[0, -6], [hd*0.3, -6], [hd*0.3, 0], [hd/2, 0], [hd*0.42, 10], [hd*0.62, 22], [hd*0.6, 30], [hd*0.4, 35], [0, 36]]);
}
