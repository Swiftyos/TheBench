// Ukulele
// also: uke, small guitar, four string guitar
// A small four-stringed guitar: the strings shake the thin top, and the hollow body makes it loud.
place("hand");
body_length = 250;   // how long the body is
body_width = 185;    // how wide the body is at its widest
body_depth = 62;     // how deep the body is
scale_length = 345;  // how long the strings are, from the saddle to the nut
neck_width = 38;     // how wide the neck is
frets = 12;          // how many frets there are
strings = 4;         // how many strings it has
waist = body_width*0.62; upper = body_width*0.75; w = 2.4;
module outline(o = 0) offset(o) union() {
  translate([0, body_width/2]) circle(d = body_width);
  translate([0, body_length - upper/2]) circle(d = upper);
  hull() { translate([0, body_width*0.62]) square([waist, 1], center = true); translate([0, body_length - upper*0.62]) square([waist, 1], center = true); }
}
nut = body_length*0.32 + scale_length; hole_y = body_length*0.66;
piece("back", "wood", "#7a4a26") linear_extrude(w) outline();
piece("sides", "wood", "#8a5830") translate([0, 0, w]) linear_extrude(body_depth - 2*w) difference() { outline(); outline(-w); }
piece("neck block", "wood", "#b98a57") translate([0, body_length - 12, body_depth/2]) cube([neck_width + 14, 18, body_depth - 2*w], center = true);
piece("top", "wood", "#e3b878") translate([0, 0, body_depth - w]) linear_extrude(w) difference() { outline(); translate([0, hole_y]) circle(d = body_width*0.27); }
piece("rosette", "hardwood", "#3a2414") translate([0, hole_y, body_depth]) linear_extrude(0.8) difference() { circle(d = body_width*0.36); circle(d = body_width*0.29); }
piece("neck", "hardwood", "#9c6536") translate([0, 0, body_depth]) difference() {
  union() { translate([0, body_length, 0]) rotate([-90, 0, 0]) linear_extrude(nut - body_length + 2) difference() { scale([1, 0.95]) circle(d = neck_width); translate([0, -neck_width]) square(neck_width*2, center = true); }
    hull() { translate([-neck_width/2, nut, -13]) cube([neck_width, 4, 13]); translate([-neck_width/2 - 6, nut + 95, -13]) cube([neck_width + 12, 14, 13]); } }
}
piece("fingerboard", "hardwood", "#3a2414") translate([-neck_width/2, hole_y + body_width*0.18 + 4, body_depth]) cube([neck_width, nut - hole_y - body_width*0.18 - 4, 4]);
for (i = [1 : frets]) piece("fret", "brass", "#d8c37a") translate([0, nut - scale_length*(1 - pow(2, -i/12)), body_depth + 4]) rotate([0, 90, 0]) cylinder(d = 1.6, h = neck_width - 2, center = true);
piece("nut", "bought", "#f4efe2") translate([-neck_width/2, nut - 0.5, body_depth]) cube([neck_width, 4, 7]);
piece("bridge", "hardwood", "#3a2414") translate([0, nut - scale_length, body_depth]) translate([0, 0, 4]) cube([body_width*0.42, 18, 8], center = true);
for (i = [0 : strings - 1]) {
  x = (i - (strings - 1)/2)*neck_width*0.24;
  piece("string", "bought", "#f7f4ea") hull() { translate([x, nut - scale_length, body_depth + 8.4]) sphere(d = 1); translate([x, nut + 2, body_depth + 7.4]) sphere(d = 1); }
  side = i < strings/2 ? -1 : 1; row = i < strings/2 ? i : strings - 1 - i;
  piece("tuning peg", "bought", "#e9e6df") translate([side*neck_width*0.3, nut + 34 + row*34, body_depth - 13]) { translate([0, 0, 6]) cylinder(d = 7, h = 20); translate([side*(neck_width*0.3 + 4), 0, 6]) rotate([0, 90, 0]) cylinder(d = 4, h = neck_width*0.55, center = true); translate([side*(neck_width*0.6 + 9), 0, 6]) scale([1.3, 0.5, 1]) sphere(d = 14); }
}
