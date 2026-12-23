// Turntable
// also: lazy susan, revolving tray, spinning tray, rotating stand, rotating tray, cake stand that turns
// A round tray that spins on a ring of marbles between two grooved boards, so everybody can reach the jars.
place("desk");
width = 400;      // how wide the tray is
base = 260;       // how wide the base is
board = 18;       // how thick the boards are
marbles = 12;     // how many marbles there are
marble = 16;      // how big the marbles are
jars = 4;         // how many jars there are
holds(8, "jars and dishes", "tray");
f = 3; d = 5; gap = marble - 2*d; rm = base/2 - 28; z1 = f + board; z2 = z1 + gap; top = z2 + board; cols = ["#d1495b", "#edae49", "#66a182", "#8f5aa0", "#3a8fb7"];
module track(z) translate([0, 0, z]) rotate_extrude($fn = 90) translate([rm, 0]) circle(d = marble + 0.3, $fn = 30);
for (i = [0 : 3]) rotate(i*90 + 45) piece("rubber foot", "rubber", "#2b2f33") translate([base/2 - 22, 0, 0]) cylinder(d = 18, h = f);
piece("base", "plywood", "#c98f52") difference() { translate([0, 0, f]) cylinder(d = base, h = board, $fn = 90); track(z1 + gap/2); }
for (i = [0 : marbles - 1]) piece("marble", "bought", i % 2 ? "#4fb3d9" : "#7fc8a9") rotate(i*360/marbles) translate([rm, 0, z1 + gap/2]) sphere(d = marble, $fn = 24);
piece("middle pin", "steel", "#aeb7bc") translate([0, 0, f + 4]) cylinder(d = 10, h = z2 + 10 - f - 4);
turns([0, 0, 0], [0, 0, 1]) {
  piece("tray", "plywood", "#e2b877") difference() { translate([0, 0, z2]) cylinder(d = width, h = board, $fn = 120); track(z1 + gap/2); translate([0, 0, z2 - 1]) cylinder(d = 10.6, h = 12.5); }
  piece("rope edge", "rope", "#e07a3f") translate([0, 0, top + 4.8]) rotate_extrude($fn = 96) translate([width/2 - 8, 0]) circle(d = 10, $fn = 20);
  for (i = [0 : jars - 1]) rotate(i*360/jars + 20) translate([width*0.29, 0, top]) {
    piece("loose jar", "bought", cols[i % 5]) rotate_extrude() polygon([[0, 0], [30, 0], [33, 3], [33, 58], [29, 66], [26, 68], [26, 74], [0, 74]]);
    piece("jar cap", "bought", "#f4f1e8") translate([0, 0, 74]) rotate_extrude() polygon([[0, 0], [29, 0], [29, 13], [27, 15], [0, 15]]);
  }
  piece("loose bowl", "bought", "#3f7f8c") translate([0, 0, top]) rotate_extrude() polygon([[0, 0], [26, 0], [28, 5], [44, 18], [54, 38], [50, 38], [40, 21], [24, 10], [0, 8]]);
}
