// Light sword
// also: glowing sword, laser sword, light-up sword, toy light sword
// A clear tube that glows from end to end. The batteries are in the handle, and a button turns on the strip of lights inside. It's for play and dressing up, not for hitting.
place("hand");
blade = 640;      // how long the glowing part is
handle = 250;     // how long the handle is
tube = 32;        // how wide the clear tube is
grips = 7;        // how many rubber rings there are on the handle
guard = 66;       // how wide the ring between them is
wall = 2;         // how thick the clear tube is
hd = 50; hi = hd - 4; y0 = -(blade + handle)/2; y1 = y0 + handle; glow = "#7fe9ff"; silver = "#cfd6db"; black = "#26282b";
module along(y, l, d) translate([0, y, 0]) rotate([-90, 0, 0]) cylinder(d = d, h = l);
translate([0, 0, guard/2]) {
  piece("handle", "PVC pipe", silver) difference() { along(y0, handle, hd); along(y0 - 1, handle + 2, hi); translate([-6.5, y1 - 66, 0]) cube([13, 13, 60]); }
  piece("end cap", "printed plastic", "#e4572e") { along(y0 - 8, 8, hd); difference() { along(y0, 14, hi); along(y0 - 1, 16, hi - 6); } }
  piece("collar", "printed plastic", "#e4572e") difference() { union() { along(y1 - 24, 24, hi); along(y1, 14, guard); } along(y1 - 25, 40, tube); }
  for (i = [0 : grips - 1]) piece("grip ring", "rubber", black) difference() { along(y0 + 22 + i*(handle - 120)/max(1, grips - 1), 9, hd + 6); along(y0, handle, hd); }
  piece("button", "bought", "#e4344f") translate([-6, y1 - 65.5, hi/2 - 2]) cube([12, 12, 8]);
  piece("battery box", "bought", black) translate([-15.5, y0 + 40, -sqrt(hi*hi/4 - 15.5*15.5)]) cube([31, 58, 16]);
  piece("clear plastic tube", "bought", glow) difference() { along(y1 - 24, blade + 24, tube); along(y1 - 25, blade + 26, tube - 2*wall); }
  piece("tip", "printed plastic", glow) translate([0, y1 + blade, 0]) difference() { union() { sphere(d = tube); translate([0, -10, 0]) rotate([-90, 0, 0]) cylinder(d = tube - 2*wall, h = 10); } translate([-50, -100, -50]) cube([100, 90, 100]); difference() { translate([-50, -90, -50]) cube([100, 90, 100]); rotate([90, 0, 0]) cylinder(d = tube - 2*wall, h = 10); } }
  /* A flat stick down the middle carries the lights, one strip on each side. */
  piece("light stick", "wood", "#e8c78d") translate([-(tube - 2*wall)/2 + 0.6, y1 - 20, -4]) cube([tube - 2*wall - 1.2, blade + 10, 8]);
  for (s = [-1, 1]) piece("LED strip", "bought", "#f4fbff") translate([-5, y1 - 20, s > 0 ? 4 : -7]) cube([10, blade + 10, 3]);
}
