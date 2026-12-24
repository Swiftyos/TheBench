// Maze robot
// also: micromouse, maze solving robot, robot mouse, labyrinth robot
// A robot mouse that finds its own way out of a maze: it feels the walls with a sensor in front and one on each side, and remembers every turn.
place("floor");
cell = 140;       // how wide the paths are
paths = 3;        // how many paths there are side by side
wall = 46;        // how high the walls are
post = 10;        // how thick the walls are
mouse = 110;      // how long the mouse is
floor_t = 9; half = paths*cell/2; mx = paths % 2 == 0 ? cell/2 : 0; my = -half + cell*0.42; w = mouse*0.66; h = mouse*0.44; wd = mouse*0.36;
module panel(x, y, v) translate([-half + x*cell, -half + y*cell, floor_t]) rotate(v*90) translate([post/2, -post/2, 0]) cube([cell - post, post, wall]);
piece("floor", "plywood", "#e9e2cf") translate([0, 0, floor_t/2]) cube([2*half + post, 2*half + post, floor_t], center = true);
for (i = [0 : paths], j = [0 : paths]) piece("post", "wood", "#d13b2e") translate([-half + i*cell, -half + j*cell, floor_t]) translate([-post/2, -post/2, 0]) cube([post, post, wall + 2]);
for (i = [0 : paths - 1]) { gate = floor(paths/2);
  if (i != gate) piece("wall", "wood", "#f7f4ea") panel(i, 0, 0);
  if (i != paths - 1) piece("wall", "wood", "#f7f4ea") panel(i, paths, 0);
  for (x = [0, paths]) piece("wall", "wood", "#f7f4ea") panel(x, i, 1);
}
for (q = [[1, 0, 1], [1, 2, 1], [2, 1, 0], [0, 2, 0], [1, 2, 0], [3, 1, 0], [2, 3, 1]]) if (q[0] < paths + q[2] - 0 && q[1] < paths - 0*q[2] && (q[2] == 0 || q[0] < paths)) piece("wall", "wood", "#f7f4ea") panel(q[0], q[1], q[2]);
translate([mx, my, floor_t]) {
  piece("shell", "printed plastic", "#8f98a3") difference() {
    hull() { translate([0, mouse*0.2, 9]) scale([1, 0.9, 1]) cylinder(d = w, h = 1); translate([0, mouse*0.16, 9]) scale([w/2, mouse*0.34, h - 9]) sphere(r = 1); translate([0, -mouse*0.42, 9]) cylinder(d = mouse*0.2, h = mouse*0.12); }
    translate([0, 0, 0]) hull() { translate([0, mouse*0.2, -1]) scale([1, 0.9, 1]) cylinder(d = w - 5, h = 10); translate([0, mouse*0.16, 9]) scale([w/2 - 2.5, mouse*0.34 - 2.5, h - 11.5]) sphere(r = 1); translate([0, -mouse*0.4, -1]) cylinder(d = mouse*0.13, h = mouse*0.17); }
    translate([0, 0, -50 + 9]) cube([300, 300, 100], center = true);
    for (s = [-1, 1]) translate([s*w/2, mouse*0.12, 0]) cube([26, wd + 7, 2*wd + 7], center = true);
  }
  piece("chassis", "printed plastic", "#2b2e33") translate([0, 0, 6]) linear_extrude(3) difference() { hull() { translate([0, mouse*0.2]) scale([1, 0.9]) circle(d = w); translate([0, -mouse*0.42]) circle(d = mouse*0.2); } for (s = [-1, 1]) translate([s*w/2, mouse*0.12]) square([26, wd + 7], center = true); }
  for (s = [-1, 1]) {
    piece("ear", "felt", "#e79ab8") translate([s*w*0.28, mouse*0.02, h*0.82]) rotate([75, 0, s*12]) cylinder(d = mouse*0.24, h = 3, center = true);
    piece("distance sensor", "bought", "#17191c") translate([s*mouse*0.11, -mouse*0.33, h*0.42]) rotate([70, 0, s*28]) cylinder(d = mouse*0.09, h = 9, center = true);
    piece("gear motor", "bought", "#c9ccd0") translate([s*(w/2 - 22), mouse*0.12, wd/2]) { cube([18, 12, 10], center = true); rotate([0, 90, 0]) translate([0, 0, s*14]) cylinder(d = 3, h = 12, center = true); }
    turns([s*w/2, mouse*0.12, wd/2], [1, 0, 0]) piece("wheel", "rubber", "#23262a") translate([s*(w/2 - 4), mouse*0.12, wd/2]) rotate([0, 90, 0]) cylinder(d = wd, h = 12, center = true);
  }
  piece("nose", "rubber", "#d13b2e") translate([0, -mouse*0.53, 9 + mouse*0.07]) sphere(d = mouse*0.1);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, mouse*0.36, 13]) cube([36, 18, 8], center = true);
  piece("battery pack", "bought", "#26282c") translate([0, -mouse*0.12, 14]) cube([22, 34, 10], center = true);
  piece("skid", "printed plastic", "#2b2e33") translate([0, -mouse*0.36, 3]) { sphere(r = 3); cylinder(d = 6, h = 3); }
  piece("tail", "rubber", "#e79ab8") for (i = [0 : 4]) hull() for (k = [i, i + 1]) translate([sin(k*50)*mouse*0.07, mouse*(0.46 + 0.09*k), 11]) sphere(d = 5 - k*0.4);
}
