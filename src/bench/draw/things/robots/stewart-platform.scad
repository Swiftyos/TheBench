// Stewart platform
// also: hexapod platform, six axis platform, motion platform, flight simulator platform, moving platform
// Six servos push six rods, so the top can lift, tilt, twist and slide any way you like. That's how flight simulators move.
place("desk");
wide = 260;       // how wide the base is
top = 180;        // how wide the platform is
high = 190;       // how high the platform is
horn = 30;        // how long the servo arms are
rod = 8;          // how thick the rods are
board = 9;        // how thick the wood is
rs = wide*0.36; zs = board + 30; rj = rs + horn; rt = top*0.44; zt = high - board - 12; dark = "#26282c"; blue = "#2f7fc4"; gold = "#ffc93c"; hot = "#ff5a3c"; steel = "#c9ccd0"; tu = 13; spread = 47;
module bar(p, q, d) let (v = q - p, l = norm(v)) translate(p) rotate([0, acos(v[2]/l), atan2(v[1], v[0])]) cylinder(d = d, h = l);
module six(r, o) hull() for (k = [0 : 2], s = [-1, 1]) rotate(k*120 + o + s*16) translate([r, 0]) circle(d = 40);
piece("base", "plywood", dark) linear_extrude(board) six(wide/2, 0);
for (k = [0 : 2]) rotate(k*120) for (s = [-1, 1]) let (e = [rj, s*(tu + 19), zs], u = [rt*cos(spread), s*rt*sin(spread), zt]) {
  piece("servo", "bought", blue) { translate([rs - 8, s*tu, board + 20]) cube([40, 20, 40], center = true); translate([rs, s*(tu + 10), zs]) rotate([-s*90, 0, 0]) cylinder(d = 8, h = 8); }
  opens([rs, 0, zs], [0, 1, 0], by = 14) piece("servo arm", "printed plastic", gold) translate([0, s*(tu + 14), 0]) rotate([90, 0, 0]) linear_extrude(5, center = true) hull() { translate([rs, zs]) circle(d = 16); translate([rj, zs]) circle(d = 10); }
  piece("ball joint", "bought", steel) translate(e) { sphere(d = 13); rotate([s*90, 0, 0]) cylinder(d = 4, h = 5); }
  piece("rod", "aluminium", hot) bar(e, u, rod);
  piece("ball joint", "bought", steel) translate(u) { sphere(d = 13); cylinder(d = 5, h = 12); }
}
piece("platform", "plywood", "#f7f5ef") translate([0, 0, high - board]) linear_extrude(board) difference() { six(top/2, 60); circle(d = top*0.3); }
piece("arrow", "paper", hot) translate([0, 0, high]) linear_extrude(0.4) polygon([[0, -top*0.46], [top*0.13, -top*0.26], [-top*0.13, -top*0.26]]);
piece("cup", "bought", gold) translate([0, top*0.36, high]) difference() { cylinder(d1 = 40, d2 = 54, h = 62); translate([0, 0, 3]) cylinder(d1 = 36, d2 = 50, h = 62); }
piece("water", "clear plastic", "#6fc8ff") translate([0, top*0.36, high + 3]) cylinder(d1 = 36, d2 = 45, h = 40);
piece("tilt sensor", "bought", blue) translate([-top*0.3, 0, high + 3]) cube([22, 18, 6], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, board + 7]) cube([54, 70, 14], center = true);
for (k = [0 : 2]) rotate(k*120 + 60) piece("foot", "rubber", dark) translate([wide*0.3, 0, board]) cylinder(d = 14, h = 3);
piece("joystick", "bought", dark) rotate(60) translate([wide*0.36, 0, board + 6]) { cube([40, 40, 12], center = true); cylinder(d = 10, h = 26); translate([0, 0, 28]) sphere(d = 20); }
piece("USB socket", "bought", steel) rotate(180) translate([wide*0.36 + 15, 0, board + 2]) cube([8, 9, 4], center = true);
