// Coffee dripper stand
// also: pour over stand, coffee filter stand, drip coffee maker, pour over coffee station
// A wooden arm holds a cone of paper filter and coffee above your cup. Pour hot water in slowly and the coffee drips through.
place("desk");
height = 230;     // how high the shelf is
width = 170;      // how wide it is
depth = 150;      // how deep it is
cone = 116;       // how wide the cone is
board = 18;       // how thick the wood is
cup = 84;         // how wide the cup is
b = board; r = cone/2; y = -depth/2 + 74; H = height;
piece("base", "hardwood", "#b9783f") difference() { translate([-width/2, -depth/2, 0]) cube([width, depth, b]); translate([0, y, b - 5]) cylinder(d = cup*1.18, h = 20); }
for (s = [-1, 1]) piece("post", "wood", "#b9783f") translate([s*(width/2 - 24), depth/2 - 22, b - 12]) cylinder(d = 18, h = H - b + 12 + 10);
piece("shelf", "hardwood", "#b9783f") difference() { translate([0, 0, H]) linear_extrude(b) hull() { translate([-width/2, depth/2 - 44]) square([width, 44]); translate([0, y]) circle(d = cone*0.98); } translate([0, y, H - 1]) cylinder(d = cone*0.66, h = b + 2); }
piece("drip tray", "bought", "#c3c8ce") translate([0, y, b - 5]) cylinder(d = cup*1.18 - 1, h = 3);
piece("clay cone", "clay", "#f4f1e8") translate([0, y, H + b]) rotate_extrude() polygon([[r*0.22, -52], [r*0.3, -52], [r*0.62, -4], [r*0.8, 0], [r*0.8, 5], [r*0.7, 7], [r, 58], [r - 5, 58], [r*0.52, -8], [r*0.22, -46]]);
piece("cone handle", "clay", "#f4f1e8") translate([-r*0.86, y, H + b + 30]) rotate([90, 0, 0]) rotate_extrude() translate([17, 0]) circle(d = 8);
piece("paper filter", "paper", "#e8d8b4") translate([0, y, H + b]) rotate_extrude() polygon([[r*0.52, -4], [r - 5, 57], [r - 3, 70], [r - 5, 70], [r*0.52 - 2, -4]]);
translate([0, y, b - 2]) { piece("cup", "clay", "#d8342c") { difference() { cylinder(d1 = cup*0.8, d2 = cup, h = cup*0.85); translate([0, 0, 6]) cylinder(d1 = cup*0.8 - 10, d2 = cup - 9, h = cup*0.85); } translate([-cup*0.49, 0, cup*0.45]) rotate([90, 0, 0]) difference() { rotate_extrude() translate([cup*0.22, 0]) circle(d = 9); translate([cup*0.05, -cup, -20]) cube([cup, 2*cup, 40]); } } }
