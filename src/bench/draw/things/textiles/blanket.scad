// Blanket
// also: throw, throw blanket, wool blanket, picnic blanket, sofa throw
// A thick woven blanket, drawn folded up, with stripes and a fringe along its ends.
place("floor");
width = 620;      // how wide it is
fold = 400;       // how deep it is when it's folded
layers = 2;       // how many times it's folded back and forth
thick = 14;       // how thick the blanket is
stripe = 36;      // how wide the stripes are
fringe = 60;      // how long the fringe is
step = thick + 1.5; top = 2*layers; h = top*step; d = fold/2; drop = h*0.55; r = (step + thick)/2;
module side() { for (k = [0 : top]) translate([-d, k*step]) square([2*d, thick]);
  for (k = [0 : top - 1]) translate([k%2 ? d : -d, k*step + (step + thick)/2]) intersection() { difference() { circle(r = r); circle(r = r - thick); } translate([k%2 ? 0 : -2*r, -2*r]) square([2*r, 4*r]); }
  translate([-d - r - 1, h]) square([r + 2, thick]);
  translate([-d - r - 1, h - thick]) intersection() { circle(r = 2*thick); translate([-2*thick, 0]) square(2*thick); }
  translate([-d - r - 1 - 2*thick, h - thick - drop]) square([thick, drop + 0.1]); }
module notch() translate([-d - r - 1 - thick, h - thick - drop - 1]) square([thick + 1, drop + thick + 1]);
bands = [[0, 1, "#2f5d62"], [1, 2, "#f2c14e"], [2, 2.5, "#2f5d62"], [2.5, 3, "#f4ede0"], [3, 3.5, "#2f5d62"], [3.5, 4.5, "#d1495b"]];
module band(a, b, c, n) piece(n, "wool", c) translate([a, 0, 0]) rotate([90, 0, 90]) linear_extrude(b - a) difference() { side(); notch(); }
for (s = [0, 1]) mirror([s, 0, 0]) for (b = bands) band(width/2 - (b[1] + 1)*stripe, width/2 - (b[0] + (b[0] > 0 ? 1 : 0))*stripe, b[2], b[2] == "#2f5d62" ? "ground stripe" : "bright stripe");
band(-width/2 + 5.5*stripe, width/2 - 5.5*stripe, "#2f5d62", "middle");
piece("fringe", "yarn", "#f4ede0") translate([0, -d - r - 1 - 1.5*thick, h - thick - drop]) rotate([90, 0, 0]) linear_extrude(thick*0.6, center = true) { translate([-width/2, -8]) square([width, 8]); n = floor(width/22); for (i = [0 : n - 1]) translate([-width/2 + (i + 0.5)*width/n, -7]) polygon([[-3, 0], [3, 0], [7, -fringe + 6], [3, -fringe + 7], [-3, -fringe + 7], [-7, -fringe + 6]]); }
