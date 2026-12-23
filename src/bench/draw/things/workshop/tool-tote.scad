// Tool tote
// also: open toolbox, tool carrier, tool caddy, carpenter's tote, tool trug
// An open wooden box with a round bar across the top to carry it by. Everything is in sight and in reach.
place("floor");
width = 560;      // how wide it is
depth = 230;      // how deep it is
side = 120;       // how high the sides are
height = 330;     // how high the handle is
end = 18;         // how thick the ends are
bar = 30;         // how thick the handle is
holds(12, "tools", "bottom");
iw = width - 2*end; id = depth - 28; steel = "#c3cbd0";
for (s = [-1, 1]) piece("end", "wood", "#c08a50") translate([s*(width - end)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(end, center = true) difference() {
  offset(-14) offset(14) union() { translate([-id/2, 0]) square([id, side + 8]); hull() { translate([0, height]) circle(d = bar + 40); translate([-id/2 + 22, side*0.7]) square([id - 44, 10]); } }
  translate([0, height]) circle(d = bar + 0.4);
}
for (s = [-1, 1]) piece("side", "wood", "#d9b382") translate([0, s*(depth - 14)/2, side/2]) { cube([width, 14, side], center = true); fillet(5, "top"); }
piece("bottom", "plywood", "#e8cfa0") translate([0, 0, 4.5]) cube([iw, id, 9], center = true);
piece("handle", "hardwood", "#8a5a30") translate([0, 0, height]) rotate([0, 90, 0]) cylinder(d = bar, h = width + 24, center = true);
piece("divider", "plywood", "#e8cfa0") translate([0, id*0.17, 9 + 45]) cube([iw, 9, 90], center = true);
piece("tool rack", "wood", "#e0b987") translate([-iw*0.27, id*0.34 + 4, side - 32]) { cube([iw*0.46, id*0.33 - 6, 20], center = true); hole(9, [for (i = [-1.5 : 1.5]) [i*iw*0.1, 0]]); }
for (i = [0 : 3]) translate([-iw*0.27 + (i - 1.5)*iw*0.1, id*0.34 + 4, side - 22]) { piece("screwdriver handle", "bought", ["#d1495b", "#edae49", "#3a8fb7", "#3f9b6b"][i]) { cylinder(d1 = 16, d2 = 26, h = 14); translate([0, 0, 14]) cylinder(d = 26, h = 56, $fn = 8); translate([0, 0, 70]) sphere(d = 23); }
  piece("screwdriver blade", "bought", steel) translate([0, 0, -86]) cylinder(d = 7, h = 87); }
translate([iw*0.24, -id*0.2, 9]) rotate([0, 12, 0]) { piece("hammer handle", "bought", "#c8553d") translate([0, 0, 8]) scale([1, 0.75, 1]) cylinder(d1 = 34, d2 = 24, h = 262); piece("hammer head", "bought", "#5b6166") translate([0, 0, 278]) rotate([0, 90, 0]) { translate([0, 0, -34]) cylinder(d = 30, h = 66); translate([0, 0, -56]) cylinder(d = 36, h = 24); translate([0, 0, 32]) hull() { cylinder(d = 28, h = 1); translate([12, 0, 44]) cube([4, 28, 4], center = true); } } }
piece("wooden mallet", "hardwood", "#b5793f") translate([-iw*0.2, -id*0.18, 9]) { cylinder(d1 = 26, d2 = 32, h = 190); translate([0, 0, 225]) cube([125, 62, 76], center = true); }
