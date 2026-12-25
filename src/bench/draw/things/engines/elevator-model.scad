// Elevator model
// also: lift model, model elevator, toy lift, elevator shaft model
// Press a button and the car comes to your floor. A motor at the top winds the rope, and a weight on the other end does half the work.
place("desk");
floors = 3;       // how many floors there are
step = 150;       // how high each floor is
car = 90;         // how wide the car is
rooms = 170;      // how wide the rooms are
depth = 170;      // how deep it is
wood = 9;         // how thick the plywood is
stop = 1;         // how many floors up the car is
at = min(stop, floors - 1); b = 18; H = floors*step; sw = car + 40; W = sw + rooms; x0 = -W/2; sx = x0 + sw/2; yb = depth/2; top = b + H; cy = -yb + car/2 + 14; z0 = b + at*step + 4; ch = step - 34; yw = yb - wood - 14; r = (yw - cy)/2; zp = top + wood + r + 10; cz = b + (floors - at - 0.45)*step*0.84; red = "#e8452f"; blue = "#2f7fc4"; pine = "#f0dcb4"; dark = "#26282c"; gold = "#ffc93c"; oak = "#c08a4e";
piece("base", "wood", "#8a5a33") translate([0, 0, b/2]) cube([W + 40, depth + 40, b], center = true);
piece("back wall", "plywood", pine) translate([x0, yb - wood, b]) cube([W, wood, H]);
piece("side wall", "plywood", blue) translate([x0 + W - wood, -yb, b]) cube([wood, depth - wood, H]);
for (i = [0 : floors - 1]) { z = b + i*step; if (i > 0) piece("floor", "plywood", oak) translate([x0 + sw, -yb, z - wood]) cube([rooms - wood, depth - wood, wood]);
  piece("floor number", "paper", red) translate([x0 + sw + rooms*0.6, yb - wood, z + step*0.44]) rotate([90, 0, 0]) linear_extrude(0.6) text(str(i + 1), size = step*0.3, halign = "center");
  piece("button", "bought", gold) translate([x0 + sw + 20, yb - wood - 4, z + step*0.36]) cube([12, 8, 12], center = true);
  piece("LED", "bought", i == at ? "#5fe070" : "#3a5a3c") translate([x0 + sw + 20, yb - wood, z + step*0.54]) rotate([90, 0, 0]) cylinder(d = 10, h = 7); }
piece("table", "wood", red) translate([x0 + sw + rooms*0.62, -6, b]) { cylinder(d = 12, h = 34); translate([0, 0, 34]) cylinder(d = 56, h = 6); }
piece("roof", "plywood", blue) translate([x0, -yb, top]) linear_extrude(wood) difference() { square([W, depth]); translate([sw/2, cy + yb]) circle(d = 12); translate([sw/2, yw + yb]) circle(d = 12); }
for (s = [-1, 1]) piece("guide rod", "steel", "#c9ccd0") translate([sx + s*(car/2 + 11), cy, b - 8]) cylinder(d = 8, h = H + 8 + wood);
slides([0, 0, 1], by = step*0.8) {
  piece("car", "plywood", red) translate([sx, cy, z0 + ch/2]) difference() { cube([car, car, ch], center = true); translate([0, -wood, 0]) cube([car - 2*wood, car, ch - 2*wood], center = true); translate([0, 0, 6]) cube([car*2, car*0.5, ch*0.5], center = true); }
  for (s = [-1, 1], z = [0.12, 0.88]) piece("guide", "printed plastic", dark) translate([sx + s*(car/2 + 8), cy, z0 + ch*z]) difference() { cube([16, 20, 12], center = true); translate([s*3, 0, 0]) cylinder(d = 9, h = 30, center = true); }
  piece("passenger", "wood", gold) translate([sx, cy, z0 + wood]) { cylinder(d1 = 36, d2 = 22, h = ch*0.36); translate([0, 0, ch*0.36 + 12]) sphere(d = 30); }
}
piece("car rope", "rope", dark) translate([sx, cy, z0 + ch]) cylinder(d = 3, h = zp - z0 - ch);
piece("weight", "steel", "#6b7078") translate([sx, yw, cz]) cylinder(d = 25, h = 60);
piece("weight rope", "rope", dark) translate([sx, yw, cz + 60]) cylinder(d = 3, h = zp - cz - 60);
turns([sx, (cy + yw)/2, zp], [1, 0, 0]) piece("pulley", "printed plastic", gold) translate([sx, (cy + yw)/2, zp]) rotate([0, 90, 0]) difference() { union() { cylinder(r = r - 1.6, h = 8, center = true); for (z = [-5, 5]) translate([0, 0, z]) cylinder(r = r + 5, h = 3, center = true); } for (a = [0 : 90 : 270]) rotate(a) translate([r*0.56, 0, 0]) cylinder(r = r*0.24, h = 40, center = true); }
translate([sx + 34, (cy + yw)/2, zp]) { piece("stepper motor", "bought", dark) { cube([40, 42, 42], center = true); translate([-40, 0, 0]) rotate([0, 90, 0]) cylinder(d = 5, h = 26); } piece("motor stand", "wood", oak) translate([-20, -30, top + wood - zp]) cube([40, 60, zp - top - wood - 21]); }
piece("battery box", "bought", dark) translate([x0 + W - 50, 28, top + wood + 8]) cube([62, 58, 16], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([x0 + W - 50, -40, top + wood + 7]) cube([70, 54, 14], center = true);
piece("switch", "bought", red) translate([x0 + W - 110, -yb + 26, top + wood + 6]) cube([20, 14, 12], center = true);
