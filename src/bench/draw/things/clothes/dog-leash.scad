// Dog leash
// also: dog lead, rope lead, puppy lead, walking lead
// A soft rope with a loop for your hand at one end and a snap hook for the collar at the other, coiled up ready for a walk.
place("desk");
rope = 11;        // how thick the rope is
coil = 170;       // how wide the coil is
turns = 3;        // how many turns there are in the coil
grip = 150;       // how long the hand loop is
sleeve = 42;      // how long each leather sleeve is
hook = 52;        // how long the snap hook is
R = coil/2; t = rope/2; n = 8; s = 24; rise = rope*1.02; zt = t + turns*rise; x0 = R*0.6 + 30; red = "#d1344b";
/* The way the rope goes: in from the hook, round the coil, out to the hand loop and back to where the loop began. */
path = concat([[-R*0.6 - 34 - sleeve, -R, t], [-R*0.6 - 20, -R, t]], [for (i = [0 : turns*s]) let(a = -90 + i*360/s, q = R + 3*sin(a*2.7)*sin(i*180/turns/s)) [q*cos(a), q*sin(a), t + rise*i/s]],
  [[x0*0.55, -R, zt*0.72 + t*0.28], [x0, -R, t + 4], [x0 + sleeve, -R, t]], [for (a = [20 : 20 : 340]) [x0 + sleeve + grip*(1 - cos(a))/2, -R + (a < 180 ? 1 : -1)*grip*0.27*pow(abs(sin(a)), 1.1)*sin(a/2)*1.2 + (a < 180 ? 0 : 0), t]], [[x0 + sleeve + 2, -R - 0.5, t]]);
m = len(path);
function unit(v) = v/norm(v);
rings = [for (i = [0 : m - 1]) let(d = unit(path[min(i + 1, m - 1)] - path[max(i - 1, 0)]), e = unit(cross(d, [0, 0, 1])), u = cross(e, d)) for (k = [0 : n - 1]) path[i] + t*(cos(k*360/n)*e - sin(k*360/n)*u)];
sides = concat([[for (k = [0 : n - 1]) k]], [for (i = [0 : m - 2], k = [0 : n - 1]) let(p = i*n, q = (k + 1)%n) [p + k, p + n + k, p + n + q, p + q]], [[for (k = [n - 1 : -1 : 0]) (m - 1)*n + k]]);
piece("rope", "rope", red) polyhedron(rings, sides);
piece("sleeve", "leather", "#6b3d1e") difference() { translate([x0 + 6, -R, t + 1.6]) rotate([0, 92, 0]) cylinder(r = t + 2.5, h = sleeve); polyhedron(rings, sides); translate([-500, -500, -50]) cube([1000, 1000, 50]); }
xs = -R*0.6 - 34 - sleeve;
piece("hook sleeve", "leather", "#6b3d1e") difference() { translate([xs - 3, -R, t]) rotate([0, 90, 0]) cylinder(r = t + 2.5, h = sleeve); polyhedron(rings, sides); translate([-500, -500, -50]) cube([1000, 1000, 50]); }
piece("snap hook", "bought", "#d9b13b") translate([xs - 3, -R, t]) rotate([0, -90, 0]) { cylinder(r = t + 1, h = 5); cylinder(d = 8, h = 16); translate([0, 0, 14]) rotate([90, 0, 90]) linear_extrude(6, center = true) translate([0, 0]) { difference() { hull() { square([14, 1], center = true); translate([0, hook - 16]) circle(d = 24); } hull() { translate([0, 7]) circle(d = 5); translate([0, hook - 17]) circle(d = 13); } } translate([9, hook*0.3]) square([7, 6]); } }
