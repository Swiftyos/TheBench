// Toilet paper holder
// also: toilet roll holder, loo roll holder, bathroom roll holder
// A roll on a round bar between two wooden arms, with a little shelf on top for a phone. Lift the bar out to change the roll.
place("wall");
width = 190;      // how wide it is
roll = 112;       // how big the roll is
paper = 100;      // how wide the roll is
shelf = 130;      // how deep the shelf is
board = 18;       // how thick the wood is
bar = 25;         // how thick the bar is
holds(3, "a phone and a candle", "shelf");
y = -board - roll/2 - 8; z = roll/2 + 45; top = z + roll/2 + 14; core = 40;
piece("back board", "hardwood", "#a9713b") translate([0, 0, 0]) rotate([90, 0, 0]) linear_extrude(board) translate([-width/2, 20]) square([width, top - 20]);
piece("shelf", "hardwood", "#c98f52") translate([0, -shelf/2, top]) linear_extrude(board) offset(10) square([width, shelf - 20], center = true);
for (s = [-1, 1]) piece("arm", "hardwood", "#a9713b") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(board, center = true) difference() {
  hull() { translate([board, 40]) square([20, top - 40]); translate([-y, z]) circle(d = 58); translate([-y, top - 10]) square([29, 10]); }
  hull() { translate([-y, z]) circle(d = bar + 1); translate([-y + 60, z + 26]) circle(d = bar + 1); }
}
turns([0, y, z], [1, 0, 0]) translate([0, y, z]) rotate([90, 0, 90]) {
  piece("roll bar", "hardwood", "#e2c08d") cylinder(d = bar, h = width + 6, center = true);
  piece("toilet roll", "bought", "#fbfaf5") translate([0, -(core - bar)/2, 0]) { difference() { cylinder(d = roll, h = paper, center = true); cylinder(d = core, h = paper + 2, center = true); } translate([-roll/2, -roll*0.85, -paper/2]) cube([1.2, roll*0.85, paper]); }
}
