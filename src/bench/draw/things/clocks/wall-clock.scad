// Wall clock
// also: round clock, kitchen clock, office clock, school clock
// A white dial in a round wooden rim. A bought battery movement sits behind it and turns the hands.
place("wall");
across = 320;     // how wide the clock is
depth = 38;       // how deep the clock is
rim = 24;         // how wide the wooden rim is
number = 27;      // how high the numbers are
hour = 10;        // how many hours it shows
minute = 9;       // how many minutes past it shows
r = across/2 - rim; mid = across/2; front = -depth + 15;   // the dial's front face
module facing(y) translate([0, y, mid]) rotate([90, 0, 0]) children();
module hand(a, y, long, w, t, tail) translate([0, y, mid]) rotate([0, a, 0]) rotate([90, 0, 0]) linear_extrude(t) { hull() { circle(d = w); translate([0, long]) circle(d = w*0.45); translate([0, -tail]) circle(d = w); } circle(d = 18); }
piece("rim", "hardwood", "#a8703a") facing(0) rotate_extrude() polygon([[r, 0], [mid - 3, 0], [mid, 4], [mid, depth*0.6], [mid - 5, depth - 5], [mid - rim*0.55, depth], [r + 2, depth - 3], [r, depth - 8]]);
piece("dial", "plywood", "#fbf8f0") facing(front + 4) cylinder(r = r, h = 4);
piece("minute marks", "card", "#23262a") facing(front) linear_extrude(1) { difference() { circle(r = r - 4); circle(r = r - 5.5); } for (i = [0 : 59]) rotate(i*6) translate([-(i % 5 == 0 ? 1.8 : 0.8), r - (i % 5 == 0 ? 13 : 9)]) square([i % 5 == 0 ? 3.6 : 1.6, i % 5 == 0 ? 8.5 : 4.5]); }
for (i = [1 : 12]) piece("number", "card", "#23262a") translate([(r - 15 - number*0.62)*sin(i*30), front, mid + (r - 15 - number*0.62)*cos(i*30) - number/2]) rotate([90, 0, 0]) linear_extrude(1) text(str(i), size = number, halign = "center");
piece("clock movement", "bought", "#2b2e33") { translate([0, front + 12, mid]) cube([56, 16, 56], center = true); facing(front + 4) cylinder(d = 8, h = 15); }
turns([0, 0, mid], [0, 1, 0]) piece("hour hand", "steel", "#23262a") hand((hour + minute/60)*30, front - 2, r*0.52, 9, 1.5, r*0.1);
turns([0, 0, mid], [0, 1, 0]) piece("minute hand", "steel", "#23262a") hand(minute*6, front - 5, r*0.8, 7, 1.5, r*0.12);
turns([0, 0, mid], [0, 1, 0]) piece("second hand", "steel", "#e4372e") hand(206, front - 8, r*0.84, 3, 1.2, r*0.24);
