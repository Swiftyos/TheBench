// Shield
// also: viking shield, round shield, wooden shield, knight shield, costume shield
// A round wooden shield of painted planks, with a metal boss in the middle that covers your hand, a leather edge, and a grip across the back.
place("hand");
across = 640;     // how wide it is
planks = 7;       // how many planks there are
board = 9;        // how thick the planks are
boss = 170;       // how wide the metal boss is
edge = 24;        // how wide the leather edge is
rivets = 12;      // how many rivets there are round the edge
leather = 3;      // how thick the leather is
r = across/2; p = across/planks; hole = boss*0.29;
translate([0, 0, r + leather]) rotate([90, 0, 0]) {
  for (i = [0 : planks - 1]) piece("plank", "plywood", i%2 ? "#f1e4c3" : "#b3202c") linear_extrude(board) difference() { intersection() { circle(r = r); translate([-r + i*p, -r]) square([p, across]); } circle(r = hole); }
  piece("edge", "leather", "#6b4226") difference() { translate([0, 0, -leather]) cylinder(r = r + leather, h = board + 2*leather); cylinder(r = r, h = board); translate([0, 0, -50]) cylinder(r = r - edge, h = 100); }
  for (i = [0 : rivets - 1]) piece("rivet", "bought", "#d9b13b") rotate((i + 0.5)*360/rivets) translate([r - edge/2, 0, board + leather - 0.5]) scale([1, 1, 0.55]) difference() { sphere(d = 15); translate([0, 0, -20]) cube(40, center = true); }
  piece("boss", "bought", "#c3c8ce") translate([0, 0, board]) rotate_extrude() polygon(concat([[hole, 0], [boss/2, 0], [boss/2, 2.5], [boss*0.36, 2.5]], [for (a = [0 : 15 : 90]) [boss*0.335*cos(a), 2.5 + boss*0.27*sin(a)]], [for (a = [90 : -15 : 0]) [(boss*0.335 - 2)*cos(a), (boss*0.27)*sin(a)]]));
  for (i = [0 : 5]) piece("rivet", "bought", "#d9b13b") rotate(i*60) translate([boss*0.43, 0, board + 2.2]) scale([1, 1, 0.55]) difference() { sphere(d = 13); translate([0, 0, -20]) cube(40, center = true); }
  piece("grip", "hardwood", "#8a5a33") translate([0, 0, -18]) { hull() for (s = [-1, 1]) translate([s*hole*0.6, 0, 9]) rotate([0, 90, 0]) cylinder(d = 26, h = 1, center = true); for (s = [-1, 1]) translate([s*(hole + 45), 0, 9]) cube([100, 34, 18], center = true); }
}
