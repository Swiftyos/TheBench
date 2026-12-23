// Yurt
// also: ger, round tent, glamping tent
// A lattice of thin laths makes a round wall. Poles run from it up to a ring at the top, and canvas goes over the whole frame.
place("outside");
across = 3200;    // how wide it is
wall = 1500;      // how high the wall is
peak = 2350;      // how high the ring at the top is
crown = 600;      // how wide the ring is
poles = 18;       // how many roof poles there are
door = 750;       // how wide the door is
belts = 2;        // how many belts hold the wall
R = across/2; da = asin((door/2 + 70)/R); rc = crown/2; cover = "#f1e9d6"; red = "#b5412f"; lean = atan((peak - wall)/(R - rc)); wd = "#a86f3c"; dh = wall - 90;
module arc(r1, r2, h, a) rotate(-90 + a) rotate_extrude(angle = 360 - 2*a, $fn = 72) translate([r1, 0]) square([r2 - r1, h]);
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 10); }
for (s = [-1, 1], i = [0 : 11]) piece("lattice lath", "wood", wd) rotate(-90 + da + 22 + i*(360 - 2*da - 44)/11) translate([0, 0, 20]) linear_extrude(wall - 60, twist = s*16, slices = 6) rotate(s*8) translate([R - 30 - (s > 0 ? 14 : 0), -17]) square([14, 34]);
piece("crown ring", "hardwood", wd) translate([0, 0, peak - 60]) rotate_extrude($fn = 48) translate([rc - 45, 0]) square([45, 69]);
for (a = [0, 90]) piece("crown bar", "hardwood", wd) translate([0, 0, peak - 20]) rotate(a + 45) intersection() { cube([crown - 88, 40, 30], center = true); if (a == 0) cube([crown, 60, 60], center = true); else difference() { cube([crown, 60, 60], center = true); cube([40, 70, 70], center = true); } }
piece("tension rope", "rope", "#e2c08d") translate([0, 0, wall - 40]) arc(R - 28, R - 4, 24, da);
for (i = [0 : poles - 1]) { a = -90 + (i + 0.5)*360/poles; if (abs(((a + 90 + 180) % 360) - 180) > da) piece("roof pole", "wood", wd) line([(R - 30)*cos(a), (R - 30)*sin(a), wall - 6], [(rc - 12)*cos(a), (rc - 12)*sin(a), peak - 32], 34); }
piece("wall cloth", "cloth", cover) arc(R - 3, R, wall, da);
piece("roof cloth", "cloth", "#faf5e8") rotate_extrude($fn = 72) polygon([[rc - 10, peak + 16], [R + 30, wall + 16 - 40*tan(lean)], [R + 30, wall + 12 - 40*tan(lean)], [R + 34, wall - 160], [R + 37, wall - 160], [R + 34, wall + 16 - 40*tan(lean) + 4], [rc - 10, peak + 20]]);
for (i = [0 : belts - 1]) piece("belt", "cloth", red) translate([0, 0, wall*(0.8*(i + 0.5)/belts)]) arc(R, R + 3, 60, da);
piece("roof trim", "cloth", red) translate([0, 0, wall - 158]) rotate_extrude($fn = 72) translate([R + 37, 0]) square([3, 70]);
translate([0, -R*cos(da) - 10, 0]) { for (s = [-1, 1]) piece("door post", "wood", "#8a5a34") translate([s*(door/2 + 50), 0, wall/2]) cube([100, 100, wall], center = true);
  piece("door head", "wood", "#8a5a34") translate([0, 0, wall - 37.5]) cube([door, 100, 75], center = true); piece("door sill", "wood", "#8a5a34") translate([0, 0, 23.5]) cube([door, 100, 47], center = true); }
opens([-door/2, -R*cos(da) - 40, 0], [0, 0, 1], by = -100) translate([0, -R*cos(da) - 40, 48]) { h = dh - 44; for (i = [-2 : 2]) piece("door board", "wood", "#2f7d8a") translate([i*(door - 8)/5, 0, h/2]) cube([(door - 8)/5 - 2, 22, h - 4], center = true);
  for (z = [0.15, 0.85]) piece("door ledge", "wood", "#e4a93c") translate([0, 22, h*z]) cube([door - 30, 22, 100], center = true); piece("door handle", "bought", "#c9a227") translate([door/2 - 70, -11, h*0.5]) rotate([90, 0, 0]) { cylinder(d = 14, h = 26); translate([0, 0, 30]) sphere(d = 36, $fn = 16); } }
