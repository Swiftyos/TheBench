// Baseball cap
// also: cap, trucker cap, sports cap, peaked cap, dad hat
// A round cap of six cloth panels with a stiff curved peak that keeps the sun out of your eyes. A strap at the back makes it fit.
place("body");
round = 580;      // how far it is round the head
crown = 118;      // how high the crown is
peak = 72;        // how far the peak sticks out
curve = 135;      // how flat the peak is: a small number bends it more
cloth = 3;        // how thick the cloth is
r = round/2/PI; long = 1.1; wide = 0.9; front = r*long; lift = 30;
module dome(o) scale([wide, long, 1]) rotate_extrude() polygon(concat([[0, 0]], [for (t = [0 : 6 : 90]) [(r + o)*pow(cos(t), 0.72) + 0.01, 20 + (crown - 20 + o)*sin(t)]], [[0, crown + o]]));
module full(o) { dome(o); translate([0, 0, o < 0 ? -1 : 0]) scale([wide, long, 1]) cylinder(r = r + o, h = 21); }
module bend(o) translate([0, 0, lift - curve]) rotate([98, 0, 0]) cylinder(r = curve + o, h = r*4, center = true, $fn = 96);
module under() intersection() { bend(0); translate([-r*2, -r*3 - r*0.35, -60]) cube([r*4, r*3, lift + 61]); }
module gap() translate([0, front, 18]) rotate([90, 0, 0]) scale([1, 1.1, 1]) cylinder(r = 34, h = 60, center = true);
for (i = [0 : 5]) piece("panel", "cotton", i == 1 || i == 0 ? "#f4efe2" : "#1d3f72") difference() { intersection() { full(0); rotate(i*60 - 120) translate([0, 0, -1]) linear_extrude(crown*2) polygon([[0, 0], [r*3*cos(-30), r*3*sin(-30)], [r*3, 0], [r*3*cos(30), r*3*sin(30)]]); } full(-cloth); under(); gap(); }
piece("peak", "cotton", "#c8323c") difference() { intersection() { difference() { bend(4); bend(0); } translate([0, -front*0.55, -60]) linear_extrude(200) scale([1, (peak + front*0.45)/(r*0.86)]) circle(r = r*0.86); translate([-r*2, -r*4, -60]) cube([r*4, r*4 - r*0.3, 200]); } full(0); }
piece("button", "cotton", "#c8323c") translate([0, 0, crown]) scale([1, 1, 0.5]) sphere(d = 15);
piece("strap", "cotton", "#1d3f72") translate([0, 0, 2]) intersection() { scale([wide, long, 1]) difference() { cylinder(r = r + 2.5, h = 17); translate([0, 0, -1]) cylinder(r = r, h = 19); } translate([-44, 0, -1]) cube([88, r*2, 20]); }
piece("buckle", "bought", "#c9a227") translate([-8, front + 3, 10.5]) difference() { cube([14, 4, 23], center = true); cube([8, 5, 17], center = true); }
