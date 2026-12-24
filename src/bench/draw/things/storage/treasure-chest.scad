// Treasure chest
// also: pirate chest, wooden chest, barrel top trunk, dome top chest
// A plank chest with a rounded lid, metal straps and a big lock. The lid is made of narrow strips, like half a barrel.
place("floor");
width = 460;      // how wide it is
depth = 280;      // how deep it is
height = 180;     // how high the box is
staves = 9;       // how many strips there are in the lid
planks = 3;       // how many planks there are on each side
strap = 30;       // how wide the straps are
holds(12, "treasure", "bottom");
b = 18; t = 12; R = depth/2; in = width - 2*b; ph = height/planks; wood = "#9a5f32"; wood2 = "#8a5229"; iron = "#d0a43a"; ang = 180/staves; sx = width*0.31;
for (s = [-1, 1], i = [0 : planks - 1]) { piece(s < 0 ? "front plank" : "back plank", "wood", i % 2 ? wood2 : wood) translate([0, s*(R - b/2), (i + 0.5)*ph]) cube([width, b, ph - 1], center = true); piece("end plank", "wood", i % 2 ? wood : wood2) translate([s*(width - b)/2, 0, (i + 0.5)*ph]) cube([b, depth - 2*b, ph - 1], center = true); }
piece("bottom", "plywood", wood2) translate([0, 0, 6]) cube([in, depth - 2*b, 12], center = true);
for (s = [-1, 1]) { piece("front strap", "steel", iron) translate([s*sx, -R - 1, height/2]) cube([strap, 2, height - 2], center = true); piece("rope handle", "rope", "#d9c08a") translate([s*width/2, 0, height*0.62]) for (k = [0 : 9]) hull() { translate([s*22*sin(k*18), -46*cos(k*18), -16*sin(k*18)]) sphere(d = 13, $fn = 12); translate([s*22*sin(k*18 + 18), -46*cos(k*18 + 18), -16*sin(k*18 + 18)]) sphere(d = 13, $fn = 12); } }
opens([0, R, height], [1, 0, 0], by = -100) translate([0, 0, height + 1]) {
  for (s = [-1, 1]) piece("lid end", "wood", wood2) translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) intersection() { circle(r = R - t, $fn = 2*staves); translate([-R, 0]) square([2*R, R]); }
  for (i = [0 : staves - 1]) piece("stave", "wood", i % 2 ? wood : wood2) rotate([90, 0, 90]) linear_extrude(width, center = true) rotate((i + 0.5)*ang) polygon([[(R - t)*cos(ang/2), -(R - t)*sin(ang/2)], [R*cos(ang/2), -R*sin(ang/2) + 0.3], [R*cos(ang/2), R*sin(ang/2) - 0.3], [(R - t)*cos(ang/2), (R - t)*sin(ang/2)]]);
  for (s = [-1, 1]) piece("lid strap", "steel", iron) translate([s*sx, 0, 0]) rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { circle(r = R + 2, $fn = 2*staves); circle(r = R + 0.05, $fn = 2*staves); translate([-2*R, -2*R]) square([4*R, 2*R]); }
  piece("hasp", "bought", iron) translate([0, -R - 0.2, 0]) rotate([90, 0, 0]) linear_extrude(3) hull() { translate([0, 16]) square([44, 30], center = true); translate([0, -22]) circle(d = 32); }
}
piece("lock", "bought", iron) translate([0, -R, height - 62]) rotate([90, 0, 0]) difference() { linear_extrude(14) offset(8) square([56, 44], center = true); translate([0, 3, 8]) cylinder(d = 13, h = 10); translate([-3.5, -16, 8]) cube([7, 18, 10]); }
