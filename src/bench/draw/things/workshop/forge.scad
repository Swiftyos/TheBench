// Forge
// also: coal forge, blacksmith's forge, blacksmith forge, hearth, metal heating fire
// A steel table with a bed of burning coals. Turning the crank blows air into the fire, which makes it hot enough to bend iron. The hood takes the smoke away. Use it outdoors.
place("outside");
width = 900;      // how wide the hearth is
depth = 620;      // how deep the hearth is
height = 780;     // how high the hearth is
rim = 90;         // how high the hearth's edge is
hood = 1750;      // how high the chimney reaches
pipe = 160;       // how wide the chimney is
fire = 300;       // how wide the fire is
steel = "#4a5058"; dark = "#2b2f34"; pale = "#8d9298"; zb = height - rim; lx = width/2 - 24; ly = depth/2 - 24; hy = depth/2; zh = height + 330; fy = -30;
module block(x, y, z) cube([x, y, z], center = true);
module rod(l, d) sweep(l, d = d);
piece("hearth", "steel", steel) translate([0, 0, zb + rim/2]) { block(width, depth, rim); shell(3, open = "top"); hole(80, [0, fy], from = "bottom", depth = 9); }
for (x = [-1, 1], y = [-1, 1]) piece("leg", "steel", dark) translate([x*lx, y*ly, zb/2]) difference() { block(48, 48, zb); translate([-x*4, -y*4, 0]) block(48, 48, zb + 2); }
for (s = [-1, 1]) piece("side bar", "steel", dark) translate([s*(lx - 21), 0, 180]) block(4, 2*ly, 40);
piece("shelf", "steel", steel) translate([0, 0, 201.5]) block(2*lx - 38, 2*ly - 30, 3);
piece("fire bricks", "brick", "#c9a27a") translate([0, fy, zb + 3]) difference() { translate([-fire/2 - 64, -fire/2 - 50, 0]) cube([fire + 128, fire + 100, 64]); translate([0, 0, 24]) cylinder(d1 = fire*0.55, d2 = fire, h = 41); cylinder(d = 60, h = 99, center = true); }
module coals(n, d, up, seed) for (i = [0 : n - 1]) { a = i*137.5 + seed; q = sqrt((i + 0.5)/n)*(fire/2 - 34); translate([q*cos(a), q*sin(a), up + 26*(1 - q/fire*2)]) rotate([a, a*1.7, 0]) scale([1, 0.85, 0.75]) sphere(d = d + (i % 3)*8, $fn = 7); }
piece("glowing coals", "stone", "#ff7a1f") translate([0, fy, zb + 34]) { translate([0, 0, 4]) cylinder(d1 = fire*0.5, d2 = fire*0.86, h = 26); coals(15, 38, 26, 0); }
piece("coal", "stone", "#26282b") translate([0, fy, zb + 34]) { translate([0, 0, 22]) difference() { cylinder(d = fire*0.95, h = 14); cylinder(d = fire*0.62, h = 40, center = true); } for (i = [0 : 15]) rotate(i*22.5) translate([fire*0.42, 0, 36]) rotate([i*50, i*31, 0]) scale([1, 0.8, 0.8]) sphere(d = 34 + (i % 3)*6, $fn = 7); }
piece("hood", "steel", steel) difference() { hull() { translate([0, hy - 150, height + 300]) block(width*0.62, 300, 4); translate([0, hy - 110, zh + 220]) cylinder(d = pipe, h = 4); } hull() { translate([0, hy - 150, height + 296]) block(width*0.62 - 6, 294, 4); translate([0, hy - 110, zh + 224]) cylinder(d = pipe - 6, h = 6); } }
piece("back shield", "steel", dark) translate([0, hy - 1.5, (height + height + 302)/2 - 20]) block(width*0.62, 3, 342);
piece("chimney", "steel", pale) translate([0, hy - 110, zh + 200]) difference() { cylinder(d = pipe + 4, h = hood - zh - 200); translate([0, 0, -1]) cylinder(d = pipe, h = 9999); }
piece("rain cap", "steel", dark) translate([0, hy - 110, hood]) { translate([0, 0, 50]) cylinder(d1 = pipe + 110, d2 = 20, h = 50); for (a = [30 : 120 : 270]) rotate(a) translate([pipe/2 + 3, 0, -20]) cylinder(d = 6, h = 74); }
piece("air pipe", "steel", pale) { translate([0, fy, zb - 180]) cylinder(d = 76, h = 181); rod([[0, fy, zb - 110], [width/2 - 130, fy, zb - 110]], 60); translate([0, fy, zb - 188]) cylinder(d = 92, h = 12); }
piece("blower", "bought", "#2f6f7f") translate([width/2 - 96, fy, zb - 110]) rotate([90, 0, 0]) { cylinder(d = 210, h = 90, center = true); translate([0, 0, -45]) cylinder(d = 110, h = 12); translate([-110, 0, 0]) rotate([0, 90, 0]) cylinder(d = 74, h = 60); }
piece("blower strap", "steel", dark) translate([width/2 - 96, fy, zb - 2]) { block(60, 200, 4); for (s = [-1, 1]) translate([0, s*48, -55]) block(40, 4, 110); }
turns([width/2 - 96, 0, zb - 110], [0, 1, 0]) translate([width/2 - 96, fy - 51, zb - 110]) rotate([90, 0, 0]) { piece("crank", "steel", pale) { translate([0, 0, -8]) cylinder(d = 20, h = 34); translate([0, 0, 20]) hull() { cylinder(d = 26, h = 8); translate([0, 130, 0]) cylinder(d = 20, h = 8); } } piece("crank handle", "hardwood", "#a9713b") translate([0, 130, 28]) cylinder(d1 = 22, d2 = 30, h = 90); }
piece("tool rail", "steel", pale) rod([[-width*0.4, -depth/2, height - 30], [-width*0.4, -depth/2 - 60, height - 30], [width*0.12, -depth/2 - 60, height - 30], [width*0.12, -depth/2, height - 30]], 12);
piece("poker", "steel", dark) rod([[-width*0.3, -depth/2 - 74, height - 520], [-width*0.3, -depth/2 - 74, height - 20], [-width*0.3, -depth/2 - 58, height - 14], [-width*0.3, -depth/2 - 44, height - 30]], 10);
piece("iron bar", "steel", "#ffb347") translate([fire*0.12, fy - 20, zb + 112]) rotate([4, 0, 12]) translate([0, -260, 0]) block(18, 480, 18);
