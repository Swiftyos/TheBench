// Fitness band
// also: activity band, step counter band, fitness tracker, sport band, pulse band
// A slim band that counts your steps and feels your pulse. Tap the tall little display to see how far you've walked.
place("body");
width = 20;       // how wide the band is
length = 48;      // how long the middle part is
thick = 12;       // how thick the middle part is
wrist = 60;       // how thick the wrist is
holes = 7;        // how many holes there are
turn = 40;        // how far it's turned towards you, degrees
wall = 1.6; w = max(width, 19); l = max(length, 44); t = max(thick, 11); r = wrist/2; k = 0.84; band = 2.6; top = r*k + band; yl = [[-6, 7.5], [-10, 5.2], [-10, 9.8]];
module loop(o) scale([1, k]) circle(r = r + o, $fn = 48);
module pill(o) rotate([90, 0, 90]) linear_extrude(w + 2*o, center = true) hull() for (s = [-1, 1]) { translate([s*(l/2 - 5), 5]) circle(r = 5 + o, $fn = 32); translate([s*(l/2 - 9), t - 6]) circle(r = 6 + o, $fn = 32); }
translate([0, 0, top]) rotate([turn, 0, 0]) {
  piece("strap", "rubber", "#58b0a6") difference() { rotate([90, 0, 90]) linear_extrude(w, center = true) difference() { loop(band); loop(0); translate([-l*0.42, r*k - 8]) square([l*0.84, 24]); }
    for (i = [0 : holes - 1]) let(a = 116 + i*52/max(holes - 1, 1)) translate([0, -(r + 1)*sin(a), (r + 1)*k*cos(a)]) rotate([a, 0, 0]) cylinder(d = 3.4, h = 12, center = true); }
  piece("clasp", "bought", "#c3c8cc") translate([0, 0, -top + band/2]) difference() { cube([w + 4, 15, 3.4], center = true); cube([w + 0.6, 9, 9], center = true); }
  translate([0, 0, r*k - 7]) {
    piece("case", "printed plastic", "#26282c") difference() { pill(0); pill(-wall); translate([0, 0, t]) cube([w - 7, l - 14, 9], center = true); cylinder(d = 11, h = 9, center = true); }
    piece("display", "bought", "#bfe6ff") translate([0, 0, t - 2.7]) difference() { cube([w - 7.4, l - 14.4, 4], center = true); translate([0, 0, 1.2]) linear_extrude(4) { translate([0, 4.4]) text("8", size = 9, halign = "center"); translate([0, -7]) text("K", size = 9, halign = "center"); for (s = [-1, 1]) translate([s*(w/2 - 5.2), 0]) square([0.8, l - 20], center = true); } }
    piece("pulse sensor", "bought", "#ff4a3d") translate([0, 0, -0.6]) { cylinder(d = 10.6, h = 2.8); }
    piece("battery pack", "bought", "#3d6fb5") translate([0, 11, wall + 1.6]) cube([w - 2*wall - 2, 15, 3.2], center = true);
    piece("control board", "bought", "#1f6f4a") translate([0, 0, t - 4.7 - 1]) cube([w - 2*wall - 2, l - 14, 2], center = true);
    piece("vibration motor", "bought", "#8a8d90") translate([0, -12, wall]) cylinder(d = 10, h = 3);
  }
}
