// Bat box
// also: bat house, bat roost, bat shelter
// Bats climb in from below, up the grooves of the back, and sleep in narrow gaps between the boards. The slot lets hot air out.
place("wall");
width = 320;      // how wide it is
height = 560;     // how high the front is
gap = 20;         // how wide the gaps for the bats are
rooms = 3;        // how many gaps there are, one behind the other
board = 22;       // how thick the wood is
landing = 120;    // how far the back sticks out below
slope = 50;       // how much the roof drops to the front
inner = width - 2*board; in = rooms*gap + (rooms - 1)*9; T = in + 2*board; yb = T/2 - board; yf = -T/2 + board; vent = height*0.3; c = "#5a4634";
bat = [[0, 12], [5, 24], [9, 14], [18, 12], [34, 30], [56, 30], [80, 4], [64, 7], [56, -10], [42, -2], [30, -20], [14, -10], [0, -28]];
piece("back", "wood", "#8a6a45") difference() { translate([0, yb + board/2, (height + slope - landing)/2]) cube([width, board, height + slope + landing], center = true); for (z = [-landing + 14 : 13 : vent]) translate([0, yb, z]) cube([inner - 20, 5, 3], center = true); }
for (s = [-1, 1]) piece("side", "wood", c) translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[yf, 0], [yb, 0], [yb, height + slope], [yf, height + slope*board/T]]);
piece("front top", "wood", c) translate([0, yf - board/2, (vent + 15 + height)/2]) cube([width, board, height - vent - 15], center = true);
piece("front bottom", "wood", c) translate([0, yf - board/2, vent/2]) cube([width, board, vent], center = true);
for (i = [1 : rooms - 1]) piece("inside board", "plywood", "#a9855a") translate([0, yf + i*gap + (i - 0.5)*9, height/2 - 10]) cube([inner, 9, height - 60], center = true);
tilt = atan(slope/T); piece("roof", "wood", "#2f4a3f") translate([0, T/2, height + slope]) rotate([tilt, 0, 0]) translate([-width/2 - 20, -(T + 45)/cos(tilt), 0]) cube([width + 40, (T + 45)/cos(tilt), board]);
piece("bat sign", "plywood", "#f2c230") translate([0, yf - board, height*0.68]) rotate([90, 0, 0]) linear_extrude(3) scale(width/220) polygon(concat(bat, [for (i = [len(bat) - 2 : -1 : 1]) [-bat[i][0], bat[i][1]]]));
