// Solar garden light
// also: solar path light, solar stake light, garden lamp, solar lantern, pathway light
// The little panel on top fills a battery all day. When it gets dark, the light comes on by itself and shines out through the clear sides.
place("ground");
width = 128;      // how wide the roof is
glass = 96;       // how high the clear part is
post = 210;       // how high the post is
spike = 130;      // how long the spike is
ribs = 8;         // how many ribs there are
wall = 2.4;       // how thick the walls are
r = max(width, 112)/2; rg = r - 20; z0 = post; z1 = z0 + 10; z2 = z1 + glass; n = 48; foot = 11;
piece("spike", "printed plastic", "#26282c") { for (a = [0, 90]) rotate(a) rotate([90, 0, 0]) linear_extrude(5, center = true) polygon([[-15, 0], [15, 0], [0, -spike]]); }
piece("ground plate", "printed plastic", "#26282c") difference() { cylinder(r1 = 60, r2 = 54, h = foot, $fn = n); translate([0, 0, 3]) cylinder(d = 25, h = 40); }
piece("post", "aluminium", "#c3c8cc") translate([0, 0, 3]) difference() { cylinder(d = 25, h = z0 - 3); translate([0, 0, -1]) cylinder(d = 22, h = z0 + 9); }
piece("lamp floor", "printed plastic", "#26282c") translate([0, 0, z0]) { cylinder(r1 = 24, r2 = rg + 5, h = 10, $fn = n); translate([0, 0, -18]) cylinder(d = 22, h = 19); }
piece("clear sides", "clear plastic", "#fff3c9") translate([0, 0, z1]) difference() { cylinder(r1 = rg - 6, r2 = rg, h = glass, $fn = n); translate([0, 0, -1]) cylinder(r1 = rg - 9, r2 = rg - 3, h = glass + 2, $fn = n); }
for (i = [0 : ribs - 1]) piece("rib", "printed plastic", "#26282c") rotate((i + 0.5)*360/ribs) translate([0, 0, z1]) hull() { translate([rg - 6 + 2.5, 0, 0]) cylinder(d = 5, h = 0.1); translate([rg + 2.5, 0, glass - 0.1]) cylinder(d = 5, h = 0.1); }
piece("roof", "printed plastic", "#26282c") translate([0, 0, z2]) difference() { union() { cylinder(r = r, h = 5, $fn = n); translate([0, 0, 5]) cylinder(r1 = r, r2 = r - 16, h = 25, $fn = n); } translate([0, 0, 3]) cylinder(r1 = r - 6, r2 = r - 19, h = 24.6, $fn = n); translate([0, 0, 24]) cube([64.6, 64.6, 30], center = true); translate([0, 0, -1]) cylinder(d = 11, h = 9); }
piece("solar panel", "bought", "#24407c") translate([0, 0, z2 + 28.5]) difference() { cube([64, 64, 3], center = true); for (i = [-1 : 1]) translate([i*16, 0, 1.5]) cube([1.2, 70, 1.2], center = true); for (i = [-1, 1]) translate([0, i*11, 1.5]) cube([70, 1.2, 1.2], center = true); }
piece("panel shelf", "printed plastic", "#ff7a3d") translate([0, 0, z2 + 26]) difference() { cube([64, 64, 2], center = true); cube([46, 46, 9], center = true); }
piece("LED", "bought", "#ffe9a0") translate([0, 0, z2]) { translate([0, 0, -2]) cylinder(d = 11, h = 8); translate([0, 0, -8]) cylinder(d = 26, h = 6.6); translate([0, 0, -8]) scale([1, 1, 0.7]) sphere(d = 26); }
piece("battery", "bought", "#3d6fb5") translate([17, 0, z2 + 3 + 7.3]) rotate([90, 0, 0]) cylinder(d = 14.5, h = 50, center = true);
piece("charger board", "bought", "#1f6f4a") translate([-18, 0, z2 + 3 + 4]) cube([18, 40, 8], center = true);
piece("light sensor", "bought", "#ffc53d") translate([0, -r + 13, z2 + 5 + 18]) rotate([32, 0, 0]) { translate([0, 0, -6]) cylinder(d = 8, h = 7); sphere(d = 8); }
