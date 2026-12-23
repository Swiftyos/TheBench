// Wheel
// also: cart wheel, trolley wheel, robot wheel, rubber wheel, spoked wheel, tyre, tire
// A printed wheel with spokes and a rubber tyre. It turns on a steel axle, with a collar on each side to keep it there.
place("hand");
across = 160;     // how high the wheel is
thick = 40;       // how thick the wheel is
tyre = 17;        // how thick the tyre is
spokes = 5;       // how many spokes there are
axle = 12;        // how thick the axle is
grooves = 22;     // how many grooves there are in the tyre
R = across/2; ri = R - tyre; hub = axle/2 + 12; rim = ri - 7; sw = 15;
translate([0, 0, R]) rotate([90, 0, 0]) {
  turns([0, 0, 0], [0, 0, 1]) {
    piece("tyre", "rubber", "#2b2f33") difference() {
      rotate_extrude($fn = 96) translate([ri, 0]) offset(5) offset(-5) polygon([[-6, -thick/2], [tyre - 2, -thick/2], [tyre, -thick*0.3], [tyre, thick*0.3], [tyre - 2, thick/2], [-6, thick/2]]);
      cylinder(r = ri, h = thick + 2, center = true, $fn = 96);
      for (i = [0 : grooves - 1], s = [-1, 1]) rotate((i + (s > 0 ? 0.5 : 0))*360/grooves) translate([R, 0, s*thick*0.27]) rotate([s*24, 0, 0]) cube([9, R*0.09, thick*0.55], center = true);
    }
    piece("wheel", "printed plastic", "#e07a3f") difference() {
      union() {
        linear_extrude(thick - 6, center = true) difference() { circle(r = ri, $fn = 96); circle(r = rim, $fn = 96); }
        linear_extrude(thick, center = true) circle(r = hub, $fn = 48);
        linear_extrude(thick*0.45, center = true) offset(-4) offset(4) { difference() { circle(r = ri - 1, $fn = 96); circle(r = rim, $fn = 96); } circle(r = hub); for (i = [0 : spokes - 1]) rotate(i*360/spokes) polygon([[0, -sw*0.75], [ri - 3, -sw*0.45], [ri - 3, sw*0.45], [0, sw*0.75]]); }
      }
      cylinder(d = axle + 0.4, h = thick + 2, center = true);
      for (i = [0 : spokes - 1], s = [-1, 1]) rotate((i + 0.5)*360/spokes) translate([hub - 5.6, 0, s*thick/2]) cylinder(d = 6, h = 8, center = true);
    }
  }
  piece("axle", "steel", "#c3cbd0") cylinder(d = axle, h = thick + 74, center = true);
  for (s = [-1, 1]) piece("collar", "bought", "#8a9196") translate([0, 0, s*(thick/2 + 5.4)]) difference() { cylinder(d = axle + 12, h = 10, center = true); translate([axle/2 + 4, 0, 0]) rotate([0, 90, 0]) cylinder(d = 4, h = 6, center = true); }
}
