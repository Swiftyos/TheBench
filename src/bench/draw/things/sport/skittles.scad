// Skittles
// also: nine pins, ninepins, lawn bowling pins, bowling set, bowling pins
// Nine turned pins stand on their spots on a board. You roll a ball and count the pins that fall.
place("floor");
pin = 260;        // how tall the pins are
gap = 170;        // how far apart the pins stand
ball = 130;       // how big the balls are
belly = 74;       // how thick the pins are
ply = 12;         // how thick the board is
k = pin/260; rb = belly/2; side = 2.83*gap + 260; red = "#d9412f";
function spot(i) = [((i % 3) - floor(i/3))*gap*0.707, ((i % 3) + floor(i/3) - 2)*gap*0.707 + 130];
piece("board", "plywood", "#3f8f6a") linear_extrude(ply) offset(40) square([side - 80, side + 220 - 80], center = true);
for (i = [0 : 8]) translate([spot(i)[0], spot(i)[1], ply]) {
  piece("spot", "paper", "#f4f1e8") cylinder(d = belly + 14, h = 1);
  piece("loose pin", "hardwood", i == 4 ? "#f2c230" : "#ecd9b0") translate([0, 0, 1]) scale([1, 1, k]) rotate_extrude($fn = 24) polygon([[0, 0], [rb*0.68, 0], [rb*0.76, 12], [rb, 70], [rb*0.98, 100], [rb*0.72, 150], [rb*0.42, 190], [rb*0.44, 205], [rb*0.62, 228], [rb*0.56, 248], [rb*0.3, 259], [0, 261]]);
  piece("red band", "foam", red) translate([0, 0, 1 + 172*k]) rotate_extrude($fn = 24) polygon([[rb*0.56, 0], [rb*0.56 + 2, 0], [rb*0.43 + 2, 18*k], [rb*0.43, 18*k]]);
}
for (s = [-1, 1]) { piece("ball rest", "wood", "#c79a63") translate([s*95, -side/2 - 20, ply]) difference() { cylinder(d = 90, h = 20); translate([0, 0, ball/2 + 6]) sphere(d = ball, $fn = 30); }
  piece("loose ball", "hardwood", s < 0 ? red : "#2f6fb5") translate([s*95, -side/2 - 20, ply + 6 + ball/2]) sphere(d = ball, $fn = 30); }
