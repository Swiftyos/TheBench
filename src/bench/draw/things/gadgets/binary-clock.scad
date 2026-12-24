// Binary clock
// also: BCD clock, LED dot clock, geek clock, computer clock
// Lights in six columns count hours, minutes and seconds the way a computer does. Add up the 8, 4, 2 and 1 of the lights that are on to read each number.
place("desk");
width = 224;      // how wide the front is
height = 138;     // how high the front is
depth = 40;       // how deep the case is
wall = 2.6;       // how thick the case is
light = 15;       // how big the lights are
lean = 14;        // how far it leans back, degrees
w = max(width, light*13); h = max(height, light*8.2); d = max(depth, 34); on = [1, 2, 3, 4, 5, 6]; tall = [2, 4, 3, 4, 3, 4]; px = (w - 40)/6.6; pz = (h - 30)/4.2; up = 9 + d/2*sin(lean); H = up + h*cos(lean) + 14;
function lit(c, r) = floor(on[c]/pow(2, r)) % 2 == 1;
module front(x, z) translate([x, -d/2, z]) rotate([90, 0, 0]) children();
for (s = [-1, 1]) piece("cheek", "wood", "#c99a62") translate([s*(w/2 + 9), 0, 0]) rotate([90, 0, 90]) linear_extrude(18, center = true) hull() { translate([-d/2 - 16, 0]) square([d + 32 + h*sin(lean)*0.7, 6]); translate([(H - 6)*tan(lean) - d/2 - 6, H - 8]) square([d + 12, 8]); }
translate([0, 0, up]) rotate([-lean, 0, 0]) {
  piece("case", "printed plastic", "#22252a") difference() { translate([-w/2, -d/2, 0]) cube([w, d, h]); translate([-w/2 + wall, -d/2 + wall, wall]) cube([w - 2*wall, d, h - 2*wall]); }
  for (r = [0 : 3]) piece("number", "card", "#e9e6df") front(-w/2 + 17, 20 + r*pz) linear_extrude(1) text(str(pow(2, r)), size = 9, halign = "center");
  piece("back", "printed plastic", "#3a3e45") translate([0, d/2 - wall/2 - 0.2, h/2]) cube([w - 2*wall - 0.4, wall, h - 2*wall - 0.4], center = true);
  for (c = [0 : 5], r = [0 : 3]) if (r < tall[c]) piece("LED", "bought", lit(c, r) ? "#ffb02e" : "#6d6455") front(-w/2 + 46 + c*px + floor(c/2)*px*0.2, 24 + r*pz) { translate([0, 0, -8]) cylinder(d = light, h = 9); translate([0, 0, 1]) scale([1, 1, 0.5]) sphere(d = light); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - wall - 4.4, h*0.5]) cube([51, 8, 21], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([w*0.3, d/2 - 5, h*0.2]) cube([9, 11, 6], center = true);
  for (i = [0, 1]) piece("button", "bought", "#ffb02e") translate([w*0.3 + i*20, 0, h]) { translate([0, 0, -8]) cylinder(d = 8, h = 11); cylinder(d = 12, h = 1.5); }
}
