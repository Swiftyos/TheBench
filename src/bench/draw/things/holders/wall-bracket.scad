// Wall bracket
// also: hanging basket bracket, plant bracket, lantern hook, wall hook arm, scroll bracket
// A black steel arm that holds a hanging basket or a lantern away from the wall. The scroll underneath is a brace, not just a decoration.
place("wall");
reach = 300;      // how far it sticks out
height = 280;     // how high it is
plate = 40;       // how wide the wall plate is
bar = 12;         // how thick the bars are
curl = 1.6;       // how many turns the scroll has
holds(8, "a full hanging basket", "hook");
f = -3; zt = height - 30; c = "#2b2f33"; ax = reach*0.42; az = zt - bar/2 - reach*0.34; R = reach*0.34 - bar/2;
module rod(l) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) sphere(d = bar, $fn = 12); translate(l[i + 1]) sphere(d = bar, $fn = 12); }
function spiral(t) = let (a = 90 + t*360, q = R*(1 - 0.58*t/curl)) [0, f - ax - q*cos(a), az + q*sin(a)];
piece("wall plate", "steel", c) rotate([90, 0, 0]) linear_extrude(3) difference() { translate([0, height/2]) offset(8) square([plate - 16, height - 16], center = true); for (z = [22, height - 14, height*0.45]) translate([0, z]) circle(d = 6); }
piece("arm", "steel", c) { translate([0, f, zt]) rotate([90, 0, 0]) cylinder(d = bar, h = reach - 20); }
piece("hook", "bought", c) rod([for (a = [0 : 15 : 255]) [0, f - reach + 18 - 24*sin(a), zt - 24 + 24*cos(a)]]);
piece("scroll", "steel", c) rod(concat([[0, f - bar/2 + 1, 40], [0, f - ax*0.3, 34 + (az - R - 34)*0.35]], [for (i = [0 : 30]) spiral(curl*0 + (0.5 + i/30*(curl - 0.5)))]));
