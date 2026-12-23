// Rabbit hutch
// also: guinea pig hutch, rabbit cage, bunny hutch, outdoor rabbit house
// A dry box on legs with a dark bedroom at one end and a bright room with a mesh door. The felt roof slopes so rain runs off the back.
place("outside");
width = 1300;     // how wide it is
depth = 520;      // how deep it is
height = 480;     // how high the rooms are at the back
legs = 380;       // how high it is off the ground
bedroom = 430;    // how wide the bedroom is
slope = 60;       // how much higher the front is
hole = 40;        // how big the holes in the mesh are
st = 47; ply = 12; W = width; D = depth; zf = legs + ply; top = zf + height; px = -W/2 + bedroom; tilt = atan(slope/D); g = "#6f9a80"; c = "#d9b382"; zt = top + slope;
function roof(y) = top + slope*(D/2 - y)/D;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module mesh(w, h) linear_extrude(2, center = true) { for (i = [0 : round(w/hole)]) translate([-w/2 + (w - 2.5)*i/round(w/hole), -h/2]) square([2.5, h]); for (i = [0 : round(h/hole)]) translate([-w/2, -h/2 + (h - 2.5)*i/round(h/hole)]) square([w, 2.5]); }
for (x = [-1, 1]) { piece("front leg", "wood", g) translate([x*(W - st)/2, 0, 0]) side(st) polygon([[-D/2, 0], [-D/2 + st, 0], [-D/2 + st, roof(-D/2 + st)], [-D/2, zt]]);
  piece("back leg", "wood", g) translate([x*(W - st)/2, 0, 0]) side(st) polygon([[D/2 - st, 0], [D/2, 0], [D/2, top], [D/2 - st, roof(D/2 - st)]]);
  piece("side rail", "wood", g) translate([x*(W - st)/2, 0, legs - 37.5]) cube([st, D - 2*st, 75], center = true);
  piece("end wall", "plywood", c) translate([x*(W - st)/2, 0, 0]) side(ply) polygon([[-D/2 + st, legs], [D/2 - st, legs], [D/2 - st, roof(D/2 - st)], [-D/2 + st, roof(-D/2 + st)]]);
  piece("long rail", "wood", g) translate([0, x*(D - st)/2, legs - 37.5]) cube([W - 2*st, st, 75], center = true); }
piece("floor", "plywood", c) translate([0, 0, legs + ply/2]) cube([W - st - ply, D - 2*st, ply], center = true);
piece("back wall", "plywood", c) translate([0, D/2 - st/2, (legs + top)/2]) cube([W - 2*st, ply, height + ply], center = true);
piece("middle post", "wood", g) translate([px, 0, 0]) side(st) polygon([[-D/2, legs], [-D/2 + st, legs], [-D/2 + st, roof(-D/2 + st)], [-D/2, zt]]);
piece("inside wall", "plywood", c) translate([px, 0, 0]) side(ply) difference() { polygon([[-D/2 + st, zf], [D/2 - st - 1, zf], [D/2 - st - 1, roof(D/2 - st)], [-D/2 + st, roof(-D/2 + st)]]); translate([D*0.14, zf]) circle(d = 330); }
piece("roof", "plywood", c) translate([0, D/2, top]) rotate([-tilt, 0, 0]) translate([0, -D/2 - 15, 6]) cube([W + 100, D + 130, 12], center = true);
piece("roofing felt", "rubber", "#4a4f55") translate([0, D/2, top]) rotate([-tilt, 0, 0]) translate([0, -D/2 - 15, 13.5]) cube([W + 104, D + 134, 3], center = true);
dh = zt - legs - 16; dz = legs + 4 + dh/2;
module door(a, b, solid) { w = b - a - 8; translate([(a + b)/2, -D/2 + 11, dz]) { for (s = [-1, 1]) { piece("door side", "wood", "#e4a93c") translate([s*(w/2 - 23.5), 0, 0]) cube([47, 22, dh], center = true); piece("door rail", "wood", "#e4a93c") translate([0, 0, s*(dh/2 - 23.5)]) cube([w - 94, 22, 47], center = true); }
    if (solid) piece("door panel", "plywood", c) translate([0, 0, 0]) cube([w - 94, 9, dh - 94], center = true); else piece("mesh", "steel", "#8d9298") translate([0, 12, 0]) rotate([90, 0, 0]) mesh(w - 40, dh - 40); } }
opens([-W/2 + st, -D/2, 0], [0, 0, 1], by = -100) { door(-W/2 + st, px - st/2, true); piece("latch", "bought", "#2b2d30") translate([px - st/2 - 26, -D/2 - 4, dz]) cube([40, 8, 24], center = true); }
opens([W/2 - st, -D/2, 0], [0, 0, 1], by = 100) { door(px + st/2, W/2 - st, false); piece("latch", "bought", "#2b2d30") translate([px + st/2 + 26, -D/2 - 4, dz]) cube([40, 8, 24], center = true); }
