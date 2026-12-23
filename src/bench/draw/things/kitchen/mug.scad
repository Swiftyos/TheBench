// Mug
// also: coffee mug, tea cup, coffee cup, ceramic mug, stein
// A thick-walled cup with a handle big enough for three fingers.
place("desk");
across = 84;      // how wide it is across the top
height = 95;      // how high it is
wall = 5;         // how thick the wall is
handle = 13;      // how thick the handle is
belly = 4;        // how much it bulges in the middle
r = across/2;
piece("mug", "clay", "#3f6f8f") difference() {
  union() {
    rotate_extrude() polygon([[0, 0], [r - 5, 0], [r - 2, 4], [r + belly*0.7, height*0.3], [r + belly, height*0.5], [r + belly*0.6, height*0.75], [r, height - 2], [r - 2, height], [0, height]]);
    rotate(205) translate([r - 1, 0, height*0.52]) rotate([90, 0, 0]) scale([0.82, 1.05, 1]) rotate_extrude() translate([height*0.28, 0]) scale([0.75, 1]) circle(d = handle);
  }
  rotate_extrude() polygon([[0, wall + 2], [r - wall - 6, wall + 2], [r - wall, wall + 9], [r + belly - wall, height*0.5], [r - wall, height + 1], [0, height + 1]]);
}
