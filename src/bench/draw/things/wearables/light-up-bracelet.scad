// Light-up bracelet
// also: LED bracelet, glow bracelet, party wristband, light bangle, glowing wristband
// Lights of every colour run round your wrist. Press the button on the little box to change the pattern, or to turn it off.
place("body");
wrist = 64;       // how wide the hole for the wrist is
band = 22;        // how wide the band is
thick = 4;        // how thick the band is
lights = 13;      // how many lights there are
wall = 2;         // how thick the walls of the little box are
r = wrist/2; k = 0.86; bw = max(band, 20); cw = 40; ch = bw + 4; cd = 13; y0 = -r*k - thick + 1; lit = ["#ff5a4a", "#ff9a3d", "#ffe04a", "#6be07a", "#4fd8e8", "#5a8cff", "#b06bff", "#ff7ad0"];
module oval(o) scale([1, (r*k + o)/(r + o)]) circle(r = r + o, $fn = 60);
module box(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
translate([0, 0, ch/2]) rotate(180) {
  piece("band", "rubber", "#f5f2ea") linear_extrude(bw, center = true) difference() { oval(thick); oval(0); translate([-cw/2 + 4, -2*r]) square([cw - 8, r*1.2]); }
  for (i = [0 : lights - 1]) let(a = -90 + 52 + (i + 0.5)*256/lights) piece("LED", "bought", lit[i%8]) translate([(r + thick)*cos(a), (r*k + thick)*sin(a), 0]) rotate(atan2(sin(a)/k, cos(a))) { translate([-1, 0, 0]) cube([3, 7, 7], center = true); translate([0.5, 0, 0]) scale([0.5, 1, 1]) sphere(d = 7); }
  piece("case", "printed plastic", "#2b3a55") difference() { translate([0, y0, 0]) box(cw, ch, cd, 5); translate([0, y0 + 0.1, 0]) box(cw - 2*wall, ch - 2*wall, cd - wall, 3); }
  piece("lid", "printed plastic", "#ff7a3d") translate([0, y0 + 2, 0]) box(cw, ch, 2, 5);
  piece("button", "bought", "#ffc53d") translate([0, y0 - cd, 0]) rotate([90, 0, 0]) { translate([0, 0, -4]) cylinder(d = 9, h = 6); cylinder(d = 13, h = 1.2); }
  piece("battery pack", "bought", "#3d6fb5") translate([0, y0 - 2.5, 0]) cube([30, 5, 19], center = true);
  piece("control board", "bought", "#1f6f4a") translate([0, y0 - 6, 0]) cube([30, 2, 17], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([cw/2 - 3.4, y0 - 7.8, 0]) cube([6, 3.4, 9], center = true);
}
