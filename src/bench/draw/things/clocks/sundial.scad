// Sundial
// also: garden sundial, sun clock, shadow clock
// The sloping pointer throws a shadow on the hour lines and tells the time. It must slope as many degrees as your place is north, and point due north.
place("outside");
dial = 420;       // how wide the dial is
height = 820;     // how high it is
north = 52;       // how far north you are, degrees
foot = 380;       // how wide the foot is
stem = 170;       // how thick the middle of the column is
plate = 25;       // how thick the dial is
R = dial/2; F = foot/2; S = stem/2; top = height - plate; r = R*0.66; g = R*0.62; names = ["VI", "VII", "VIII", "IX", "X", "XI", "XII", "I", "II", "III", "IIII", "V", "VI"];
function turn(h) = atan2(sin(north)*sin(15*h), cos(15*h));   // where the shadow falls, h hours after noon
piece("foot", "concrete", "#a9aaa3") translate([-F, -F, 0]) cube([foot, foot, 60]);
piece("column", "concrete", "#c2c2ba") translate([0, 0, 60]) rotate_extrude() { h = top - 60; polygon([[0, 0], [F*0.86, 0], [F*0.86, h*0.05], [F*0.62, h*0.1], [S*0.8, h*0.15], [S*1.12, h*0.28], [S*1.15, h*0.38], [S*0.78, h*0.6], [S*0.66, h*0.78], [S*0.85, h*0.83], [S*0.7, h*0.86], [R*0.55, h*0.96], [R*0.6, h], [0, h]]); }
piece("dial", "concrete", "#dcd9cc") translate([0, 0, top]) rotate_extrude() polygon([[0, 0], [R - 8, 0], [R, 8], [R, plate - 3], [R - 3, plate], [0, plate]]);
translate([0, -R*0.22, height]) {
  piece("hour marks", "brass", "#7a5a1c") linear_extrude(1.5) { difference() { circle(r = r + 2); circle(r = r - 2); } for (i = [0 : 12]) rotate(-turn(i - 6)) translate([-2, R*0.16]) square([4, r - R*0.16]); }
  for (i = [0 : 12]) rotate(-turn(i - 6)) translate([0, r + R*0.05, 0]) piece("number", "brass", "#7a5a1c") linear_extrude(1.5) text(names[i], size = R*0.13, halign = "center");
  piece("pointer", "brass", "#d9a62e") rotate([90, 0, 90]) linear_extrude(5, center = true) difference() { polygon([[0, 0], [g, 0], [g, g*tan(north)]]); translate([g*0.68, g*tan(north)*0.24]) circle(r = g*0.17); }
}
