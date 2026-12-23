// Wireless charger
// also: phone charging stand, charging pad, contactless charger, charging dock
// Stand your phone on it and it starts to charge, with no plug to push in. A flat coil behind the round pad sends the power across.
place("desk");
width = 92;       // how wide it is
height = 128;     // how high the back is
lean = 66;        // how steep the back is, degrees
wall = 2.4;       // how thick the walls are
corner = 16;      // how round the corners are
phone = 74;       // how wide the phone is
w = max(width, 82); H = max(height, 116); t = 15; fz = 13; pt = 9; ph = 2*phone; c = min(corner, w/2 - 6);
module plate(o, z, h) translate([0, 0, z]) linear_extrude(h) hull() for (x = [-1, 1], y = [c, H - c]) translate([x*(w/2 - c), y]) circle(r = c + o, $fn = 32);
translate([0, -28, 0]) {
  piece("foot", "printed plastic", "#2b3a55") difference() { linear_extrude(fz) hull() for (x = [-1, 1], y = [-14, 92 - c]) translate([x*(w/2 - c), y]) circle(r = c, $fn = 32); translate([0, 0, -1]) linear_extrude(fz - wall + 1) hull() for (x = [-1, 1], y = [-14, 92 - c]) translate([x*(w/2 - c), y]) circle(r = c - wall, $fn = 32); }
  piece("bottom", "printed plastic", "#26282c") linear_extrude(3.2) hull() for (x = [-1, 1], y = [-14, 92 - c]) translate([x*(w/2 - c), y]) circle(r = c - wall - 0.3, $fn = 32);
  translate([0, 0, fz]) { translate([0, 4, 0]) rotate([lean, 0, 0]) {
      piece("back shell", "printed plastic", "#2b3a55") difference() { plate(0, 0, t - 3); plate(-wall, wall, t); }
      piece("front plate", "printed plastic", "#f5f2ea") plate(0, t - 3, 3);
      piece("soft pad", "rubber", "#ff7a3d") translate([0, H*0.56, t]) difference() { cylinder(d = 58, h = 1.5, $fn = 40); translate([0, 0, -1]) cylinder(d = 46, h = 9, $fn = 40); }
      piece("charging coil", "bought", "#c8793a") translate([0, H*0.56, t - 3 - 4]) difference() { cylinder(d = 50, h = 4, $fn = 40); translate([0, 0, -1]) cylinder(d = 20, h = 9); }
      piece("coil board", "bought", "#1f6f4a") translate([0, H*0.56, wall + 2.8]) cube([54, 54, 5.6], center = true);
      piece("ledge", "printed plastic", "#ff7a3d") translate([0, 7, t]) { translate([0, 0, 8]) cube([w*0.62, 6, 16], center = true); translate([0, 5, 14]) cube([w*0.62, 6, 4], center = true); }
      piece("phone", "bought", "#26282c") translate([0, 10 + ph/2, t + 1.5]) linear_extrude(pt) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(phone/2 - 9), y*(ph/2 - 9)]) circle(r = 9);
      piece("phone screen", "bought", "#8fd0f0") translate([0, 10 + ph/2, t + 1.5 + pt + 0.6]) difference() { cube([phone - 7, ph - 12, 1.2], center = true); linear_extrude(4) polygon([[6, 30], [-17, -5], [-2, -5], [-7, -30], [17, 6], [2, 6]]); } }
    piece("prop", "printed plastic", "#2b3a55") rotate([90, 0, 90]) linear_extrude(w*0.5, center = true) polygon([[4, 0], [4 + 74*cos(lean), 74*sin(lean)], [62, 0]]); }
  piece("LED", "bought", "#5ef07a") translate([0, -14 - c, fz*0.55]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
  piece("USB socket", "bought", "#8a8d90") translate([0, 92 - 6, 3.2 + 2.2]) cube([9, 11, 4.4], center = true);
}
