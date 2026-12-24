// Foundry furnace
// also: metal melting furnace, mini foundry, backyard foundry, aluminium furnace, metal foundry
// A steel drum with a thick lining that keeps the heat in. A gas burner blows in at the side and melts aluminium in the pot. Use it outdoors.
place("outside");
across = 380;     // how wide the drum is
height = 400;     // how high the drum is
lining = 64;      // how thick the lining is
lid = 80;         // how thick the lid is
vent = 100;       // how big the hole in the lid is
pot = 130;        // how wide the melting pot is
wall = 2; foot = 90; R = across/2; r = R - wall - lining; zf = foot + wall + lining; zt = foot + height; px = -R - 34; bz = zf + 66; steel = "#4a5058"; dark = "#26292d"; pale = "#8d9298"; clay = "#d8c7a4"; red = "#cf3a2b"; by = -r + 34;
module ring_(ro, ri, h) difference() { cylinder(r = ro, h = h); translate([0, 0, -1]) cylinder(r = ri, h = h + 2); }
module inlet(d) translate([0, by, bz]) rotate([0, 90, 0]) cylinder(d = d, h = 999);
for (a = [90 : 120 : 330]) piece("leg", "steel", dark) rotate(a) translate([R - 40, 0, 0]) { translate([0, 0, 3]) cube([60, 50, 6], center = true); translate([0, 0, foot/2]) cube([6, 40, foot], center = true); translate([10, 0, foot - 2]) cube([44, 40, 4], center = true); }
piece("drum", "steel", steel) difference() { translate([0, 0, foot]) { cylinder(r = R, h = height); shell(wall, open = "top"); } inlet(60); }
piece("lining", "concrete", clay) translate([0, 0, foot + wall]) difference() { cylinder(r = R - wall, h = height - wall); translate([0, 0, lining]) cylinder(r = r, h = height); translate([0, 0, -foot - wall]) inlet(58); }
piece("pot stand", "brick", "#c9a27a") translate([0, 0, zf]) cylinder(d = pot*0.9, h = 45);
piece("melting pot", "bought", "#3a3d42") translate([0, 0, zf + 45]) difference() { cylinder(d1 = pot*0.74, d2 = pot, h = 170); translate([0, 0, 10]) cylinder(d1 = pot*0.74 - 18, d2 = pot - 18, h = 171); }
piece("molten metal", "aluminium", "#ff8a2a") translate([0, 0, zf + 55]) cylinder(d1 = pot*0.74 - 18, d2 = pot*0.94 - 18, h = 105);
piece("lid post", "steel", pale) translate([px, 0, foot + height*0.45]) cylinder(d = 25, h = height*0.55 + lid + 20);
for (z = [0.5, 0.88]) piece("post bracket", "steel", dark) translate([px, 0, foot + height*z]) { ring_(20, 12.5, 26); translate([19, -13, 0]) cube([16.6, 26, 26]); }
opens([px, 0, 0], [0, 0, 1], by = -95) translate([0, 0, foot + height]) {
  piece("lid band", "steel", steel) ring_(R, R - wall, lid);
  piece("lid lining", "concrete", clay) difference() { cylinder(r = R - wall, h = lid - 6); translate([0, 0, -1]) cylinder(d1 = vent, d2 = vent + 20, h = lid + 2); }
  piece("lid arm", "steel", pale) { translate([px, 0, lid*0.3]) ring_(20, 13, 40); translate([-R - 16, -13, lid*0.3]) cube([17, 26, 40]); }
  piece("lid handle", "steel", dark) translate([R - 6, 0, lid*0.5]) sweep([[4, -55, 0], [70, -55, 0], [70, 55, 0], [4, 55, 0]], d = 12, bend = 22);
}
for (s = [-1, 1]) piece("carrying handle", "steel", pale) translate([0, s*(R - 1), foot + height*0.62]) sweep([[-60, 0, 0], [-60, s*40, 0], [60, s*40, 0], [60, 0, 0]], d = 12, bend = 16);
piece("burner pipe", "steel", pale) translate([r*0.55, by, bz]) rotate([0, 90, 0]) { difference() { cylinder(d = 48, h = R + 130 - r*0.55); translate([0, 0, -1]) cylinder(d = 42, h = 999); } translate([0, 0, R + 126 - r*0.55]) difference() { cylinder(d1 = 48, d2 = 84, h = 60); translate([0, 0, 1]) cylinder(d1 = 40, d2 = 78, h = 60); } }
piece("pipe collar", "steel", dark) translate([sqrt(R*R - by*by) - 6, by, bz]) rotate([0, 90, 0]) difference() { cylinder(d = 78, h = 26); translate([0, 0, -1]) cylinder(d = 48, h = 99); }
piece("gas jet", "brass", "#c9a227") translate([R + 180, by, bz]) { rotate([0, 90, 0]) { cylinder(d = 12, h = 80); translate([0, 0, 58]) cylinder(d = 26, h = 22, $fn = 6); } cube([8, 80, 8], center = true); }
piece("gas valve", "bought", red) translate([R + 262, by, bz]) { cube([40, 26, 26], center = true); translate([0, 0, 12]) cylinder(d = 10, h = 14); translate([0, 0, 24]) cylinder(d = 38, h = 10, $fn = 8); }
piece("gas hose", "bought", "#e07a1f") sweep([[R + 282, by, bz], [R + 350, by, bz], [R + 380, by, 6], [R + 380, by - 120, 6], [R + 300, by - 260, 6]], d = 12, bend = 60);
