// Bench
// also: hall bench, wooden bench, entryway bench, five board bench, dining bench
// A plain bench made from five boards: a seat, two legs with a notch cut in their feet, and two long rails that stop it rocking.
place("floor");
length = 1000;    // how long it is
depth = 320;      // how deep the seat is
height = 450;     // how high the seat is
seat = 27;        // how thick the seat is
leg = 27;         // how thick the legs are
overhang = 65;     // how far the seat sticks out past the legs
holds(180, "two people", "seat");
rail = 20; tall = 100; under = height - seat; w = depth - 40;
module foot() difference() { translate([-w/2, 0]) square([w, under]); hull() { translate([0, under*0.42]) circle(d = w*0.2); translate([-w*0.29, -1]) square([w*0.58, 1]); } }
piece("seat", "wood", "#d9a866") translate([0, 0, under]) linear_extrude(seat) offset(14) square([length - 28, depth - 28], center = true);
for (s = [-1, 1]) piece("leg", "wood", "#c08a4d") translate([s*(length/2 - overhang) - leg/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(leg) difference() { foot(); for (y = [-1, 1]) translate([y*(w/2 - rail/2), under - tall/2]) square([rail + 0.01, tall + 0.01], center = true); }
for (y = [-1, 1]) piece("long rail", "wood", "#3f6f8f") translate([0, y*(w/2 - rail/2), 0]) rotate([90, 0, 0]) linear_extrude(rail, center = true) polygon([for (s = [-1, 1], p = s < 0 ? [[-1, 0.45], [-1, 0]] : [[1, 0], [1, 0.45]]) [p[0]*(length/2 - 25), under - p[1]*tall], [length/2 - overhang - 45, under - tall], [-length/2 + overhang + 45, under - tall]]);
