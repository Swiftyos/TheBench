// Handheld game console
// also: handheld console, portable game console, pocket game, retro handheld, game gadget
// The cross on the left steers, and the coloured buttons on the right jump and shoot. A small board inside runs the games and draws them on the screen.
place("hand");
width = 192;      // how wide it is
height = 88;      // how high it is
thickness = 27;   // how thick it is
wall = 2.4;       // how thick the case is
screen = 84;      // how wide the screen is
corner = 24;      // how round the corners are
held = 48;        // how far it's tipped towards you, degrees
sh = screen*0.66; w = max(width, screen + 100); h = max(height, sh + 26, 80); t = max(thickness, 26); c = min(corner, h/2 - 10); b = wall + 0.8; xb = w/2 - 25;
module plate(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c + o, $fn = 40);
module game() { translate([-screen*0.46, sh*0.32]) text("250", size = sh*0.13); for (i = [0 : 2]) translate([screen*(0.26 + i*0.08), sh*0.38]) circle(d = sh*0.09); translate([-screen/2, -sh*0.5]) square([screen*0.42, sh*0.16]); translate([screen*0.06, -sh*0.5]) square([screen*0.44, sh*0.16]); translate([-screen*0.02, -sh*0.06]) square([screen*0.24, sh*0.09]); translate([screen*0.3, sh*0.1]) square([screen*0.16, sh*0.09]);
  translate([-screen*0.26, -sh*0.34]) { square([sh*0.14, sh*0.17]); translate([sh*0.07, sh*0.25]) circle(d = sh*0.15); } for (i = [0 : 2]) translate([screen*(0.02 + i*0.08), sh*0.12]) circle(d = sh*0.08); }
rotate([held, 0, 0]) {
  piece("case", "printed plastic", "#ff6b5a") translate([0, 0, b]) { linear_extrude(t - b) plate(0); fillet(7, "top"); shell(wall, open = "bottom"); cut("wall", "top") square([screen, sh], center = true); cut("wall", "top") for (i = [0 : 4]) translate([xb - 14 + i*6, -h*0.36]) rotate(-28) square([2.4, 13], center = true); }
  piece("back", "printed plastic", "#2b3a55") { linear_extrude(b) plate(0); fillet(2.4, "bottom"); }
  piece("display", "bought", "#a5dbea") difference() { translate([0, 0, t - wall - 2.5]) cube([screen + 6, sh + 6, 5], center = true); translate([0, 0, t - wall - 1.4]) linear_extrude(4) game(); }
  piece("direction button", "bought", "#2b2e33") translate([-xb, h*0.1, t]) { difference() { union() { cube([28, 9.5, 8], center = true); cube([9.5, 28, 8], center = true); } translate([0, 0, 4]) scale([1, 1, 0.3]) sphere(d = 8); } translate([0, 0, -7]) cube([18, 18, 7], center = true); }
  for (i = [0 : 3]) piece("button", "bought", ["#4f9fe8", "#ffd23d", "#6fdc6f", "#f5f2ea"][i]) translate([xb, h*0.1, t]) rotate(i*90) translate([12.5, 0, 0]) { translate([0, 0, -10]) cylinder(d = 11, h = 14); translate([0, 0, 4]) scale([1, 1, 0.14]) sphere(d = 11); }
  for (s = [-1, 1]) piece("start button", "bought", "#2b2e33") translate([s*11, -sh/2 - 8.5, t]) { rotate(24) translate([0, 0, 0.8]) cube([13, 4.4, 1.8], center = true); translate([0, 0, -5]) cylinder(d = 4, h = 6); }
  for (s = [-1, 1]) piece("trigger button", "bought", "#2b2e33") translate([s*(w/2 - 38), h/2 - 2, t*0.62]) cube([34, 9, 8], center = true);
  piece("speaker", "bought", "#26282c") translate([xb - 2, -h*0.36, t - wall - 6]) cylinder(d = 24, h = 6);
  piece("battery pack", "bought", "#3d6fb5") translate([0, -h*0.2, b + 4.5]) cube([62, 32, 9], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, h*0.17, b + 4]) cube([51, 21, 8], center = true);
  piece("power switch", "bought", "#ffd23d") translate([-w*0.18, h/2 - 1, t*0.5]) cube([13, 8, 6], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([0, -h/2 + 4, b + 4]) cube([9, 9, 5], center = true);
}
