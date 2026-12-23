// Smart watch
// also: fitness watch, digital watch, round watch, sports watch, watch
// Shows the time, counts your steps and feels your pulse from underneath. It buzzes on your wrist when your phone rings.
place("body");
face = 46;        // how wide the watch is
thick = 13;       // how thick the case is
strap = 22;       // how wide the strap is
holes = 6;        // how many holes there are
wrist = 60;       // how thick the wrist is
turn = 44;        // how far it's turned towards you, degrees
wall = 2; f = max(face, 40); t = max(thick, 12); r = wrist/2; band = 2.4; k = 0.84; top = r*k + band;
module loop(o) scale([1, k]) circle(r = r + o, $fn = 48);
translate([0, 0, top]) rotate([turn, 0, 0]) {
  piece("strap", "rubber", "#e4572e") difference() { rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { loop(band); loop(0); translate([-f*0.4, r*k - 7]) square([f*0.8, 20]); }
    for (i = [0 : holes - 1]) let(a = 118 + i*48/max(holes - 1, 1)) translate([0, -(r + 1)*sin(a), (r + 1)*k*cos(a)]) rotate([a, 0, 0]) cylinder(d = 3, h = 12, center = true); }
  piece("buckle", "bought", "#c3c8cc") translate([0, 0, -top + band/2]) difference() { cube([strap + 5, 13, 3], center = true); cube([strap + 0.6, 8.6, 9], center = true); }
  translate([0, 0, r*k - 6]) {
    piece("case", "printed plastic", "#c3c8cc") difference() { union() { cylinder(d = f, h = t - 2, $fn = 48); for (s = [-1, 1], e = [-1, 1]) translate([s*(strap/2 + 2), e*f*0.37, t*0.3]) cube([3.6, 10, t*0.4], center = true); } translate([0, 0, wall]) cylinder(d = f - 2*wall, h = t, $fn = 48); translate([0, 0, -1]) cylinder(d = 14, h = 9); }
    piece("bezel", "printed plastic", "#26282c") translate([0, 0, t - 2]) difference() { cylinder(d1 = f, d2 = f - 2, h = 2, $fn = 48); translate([0, 0, -1]) cylinder(d = f - 9, h = 9, $fn = 48); for (a = [0 : 30 : 330]) rotate(a) translate([0, f/2 - 3, 2]) cube([1, 3.4, 1.4], center = true); }
    piece("round display", "bought", "#bfe6ff") difference() { translate([0, 0, t - 4.5]) cylinder(d = f - 5, h = 2.5, $fn = 48); translate([0, 1.4, t - 3]) linear_extrude(4) { text("10", size = 12, halign = "center"); translate([0, -14.6]) text("09", size = 12, halign = "center"); } }
    piece("microcontroller board", "bought", "#1f6f4a") translate([0, 0, wall + 4]) cylinder(d = f - 9, h = t - 8.5 - wall);
    piece("battery pack", "bought", "#3d6fb5") translate([0, 9.4, wall + 2]) cube([28, 16, 4], center = true);
    piece("vibration motor", "bought", "#8a8d90") translate([0, -13, wall]) cylinder(d = 10, h = 4);
    piece("pulse sensor", "bought", "#26282c") translate([0, 0, 0]) { translate([0, 0, -0.8]) cylinder(d = 14, h = 2.8); }
    piece("button", "bought", "#e4572e") translate([f/2 - 5, 0, t*0.42]) rotate([0, 90, 0]) { cylinder(d = 4, h = 6); translate([0, 0, 6]) cylinder(d = 7, h = 3.4); }
  }
}
