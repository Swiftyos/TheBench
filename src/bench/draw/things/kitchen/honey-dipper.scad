// Honey dipper
// also: honey spoon, honey stick, honey wand, drizzle stick
// The grooves hold honey as long as you keep turning the stick. Stop turning, and it runs off in a thin thread.
place("hand");
length = 165;     // how long it is
head = 34;        // how thick the head is
grooves = 6;      // how many grooves there are
long = 48;        // how long the head is
stick = 11;       // how thick the stick is
r = head/2; s = stick/2; step = long/(grooves + 0.5);
function out(y) = r*pow(max(0.08, 1 - pow(2*y/long - 1, 2)), 0.4);   // how thick the head is along its length
piece("honey dipper", "hardwood", "#c98d50") translate([0, -length/2, r]) rotate([-90, 0, 0]) rotate_extrude() polygon(concat([[0, 0]],
  [for (i = [0 : grooves]) let (a = i*step, b = a + step*0.5) each [[i == 0 ? s*0.9 : s, a], [out(a + step*0.12), a + (i == 0 ? 1 : 0)], [out(b), b], [s, b]]],
  [[s*0.8, long + 6], [s*0.7, length*0.6], [s, length*0.82], [s*1.25, length*0.93], [s*0.9, length - 2], [0, length]]));
