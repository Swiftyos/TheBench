// Cheese board
// also: cheese platter, serving board, charcuterie board, cheese paddle
// A round wooden board with a handle to carry and hang it by. A groove round the edge keeps crumbs in, and two small knives lie beside the cheese.
place("desk");
across = 280;     // how wide the board is
thick = 18;       // how thick the board is
handle = 130;     // how long the handle is
grip = 44;        // how wide the handle is
knife = 150;      // how long each knife is
holds(3, "cheese and bread", "board");
R = across/2; end = R + handle - grip/2;
module outline() { circle(r = R); hull() { translate([0, R - 20]) square([grip*1.5, 20], center = true); translate([0, R + 24]) circle(d = grip*0.9); } hull() { translate([0, R + 24]) circle(d = grip*0.9); translate([0, end]) circle(d = grip); } }
piece("board", "hardwood", "#b9783f") difference() {
  linear_extrude(thick) outline();
  translate([0, 0, thick]) rotate_extrude() translate([R - 14, 0]) circle(d = 7);
  translate([0, end, -1]) cylinder(d = 16, h = thick + 2);
}
piece("cord", "rope", "#e9dcc0") for (i = [0 : 7]) hull() for (j = [i, i + 1]) translate([-14*sin(j*45), end + grip*0.42 - 20*cos(j*45), thick/2]) sphere(d = 5);
module blade(kind) linear_extrude(2) if (kind == 0) polygon([[-9, 0], [9, 0], [10, 40], [7, 62], [12, 78], [4, 72], [-2, 78], [-10, 60]]); else hull() { translate([-8, 0]) square([16, 1]); translate([0, 34]) circle(d = 40); translate([0, 52]) circle(d = 14); }
for (k = [0, 1]) translate([-R*0.16 + k*R*0.42, -R*0.78 + k*R*0.1, thick]) rotate(k*-24 + 58) translate([0, -20, 0]) {
  piece("knife blade", "bought", "#cfd4d9") translate([0, knife - 82, 5]) blade(k);
  piece("knife handle", "hardwood", "#4a2814") hull() { translate([0, 8, 6]) scale([1, 1, 0.75]) sphere(d = 16); translate([0, knife - 90, 6]) scale([1, 1, 0.75]) sphere(d = 16); }
}
translate([R*0.02, R*0.42, thick]) difference() { piece("wedge of cheese", "bought", "#ffc93a") linear_extrude(46) polygon([[-R*0.1, -R*0.5], [R*0.62, R*0.02], [R*0.34, R*0.28], [0, R*0.24]]); for (q = [[0.05, -0.36, 30, 13], [0.3, -0.2, 14, 16], [0.42, -0.1, 36, 10], [0.2, -0.05, 46, 17], [0.4, 0.1, 46, 12], [-0.06, -0.1, 18, 15]]) translate([q[0]*R, q[1]*R, q[2]]) sphere(d = q[3]); }
translate([-R*0.5, R*0.16, thick]) piece("round cheese", "bought", "#fff4dc") difference() { rotate_extrude() polygon([[0, 0], [R*0.32, 0], [R*0.34, 4], [R*0.34, 22], [R*0.32, 26], [0, 26]]); translate([0, 0, -1]) linear_extrude(40) polygon([[0, 0], [R, -R*0.75], [0, -R]]); }
