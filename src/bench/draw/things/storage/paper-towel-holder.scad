// Paper towel holder
// also: kitchen roll holder, paper towel stand, kitchen towel holder
// The roll slides down over a post on a heavy base. A thin rod beside it stops the roll unwinding when you tear one off.
place("desk");
base = 180;       // how wide the base is
roll = 125;       // how thick the roll is
paper = 260;      // how high the roll is
post = 25;        // how thick the post is
thick = 27;       // how thick the base is
rod = 12;         // how thick the thin rod is
holds(1, "a full roll", "base");
top = thick + paper + 40; rx = roll/2 + rod/2 + 0.2; core = 42;
piece("base", "hardwood", "#a9713b") rotate_extrude() polygon([[0, 0], [base/2 - 2, 0], [base/2, 2], [base/2, thick - 8], [base/2 - 2.4, thick - 2.4], [base/2 - 8, thick], [0, thick]]);
piece("post", "hardwood", "#c98f52") translate([0, 0, thick - 15]) cylinder(d = post, h = top - thick + 15);
piece("post knob", "hardwood", "#3f7f8c") translate([0, 0, top]) rotate_extrude() polygon([[0, 0], [12, 0], [17, 5], [20, 13], [19, 22], [13, 30], [0, 33]]);
piece("thin rod", "hardwood", "#c98f52") rotate(-140) translate([rx, 0, thick - 15]) cylinder(d = rod, h = paper*0.62 + 15);
piece("rod knob", "hardwood", "#3f7f8c") rotate(-140) translate([rx, 0, thick + paper*0.62 + 5]) sphere(d = rod + 8);
translate([(core - post)/2*0, 0, 0]) turns([0, 0, 0], [0, 0, 1]) piece("loose paper roll", "bought", "#fbfaf5") translate([0, 0, thick + 0.1]) { linear_extrude(paper) difference() { circle(d = roll); circle(d = core); } translate([0, -roll/2, 0]) cube([roll*0.62, 1.4, paper]); }
