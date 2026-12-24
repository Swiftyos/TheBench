// Bottle
// also: glass bottle, wine bottle, water bottle, oil bottle
// A tall green glass bottle with a cork in its neck and a label round it.
place("desk");
height = 290;     // how high it is without the cork
across = 78;      // how wide it is
neck = 30;        // how wide the neck is
shoulder = 175;   // how high the straight part is
wall = 3;         // how thick the glass is
label = 90;       // how high the label is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = across/2; n = neck/2; up = height - shoulder;
line = concat([[R - 5, 0], [R - 1, 2], [R, 6]], curve([[R, shoulder], [R*0.92, shoulder + up*0.17], [R*0.6, shoulder + up*0.34], [n, shoulder + up*0.52], [n - 1, height - 22]]));
module side(more) polygon(concat([[-30, 0]], line, [[n - 1, height + more], [-30, height + more]]));
piece("glass bottle", "bought", "#4f9a63") rotate_extrude() { difference() { side(0); offset(-wall) side(wall + 1); } difference() { translate([n - 1 - wall, height - 16]) square([wall + 3, 9]); } }
piece("cork", "cork", "#c99a62") translate([0, 0, height - 24]) cylinder(d1 = neck - 2 - 2*wall, d2 = neck + 1 - 2*wall, h = 38);
piece("label", "paper", "#f4ead2") translate([0, 0, shoulder*0.26]) difference() { cylinder(d = across + 1, h = label); translate([0, 0, -1]) cylinder(d = across, h = label + 2); translate([-across, across*0.1, -1]) cube([across*2, across, label + 2]); }
