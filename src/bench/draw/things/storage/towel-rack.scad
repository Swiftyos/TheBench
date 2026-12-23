// Towel rack
// also: towel rail, towel bar, towel holder, bathroom towel rack
// Two round bars between a pair of wooden brackets on the wall, one in front of the other, so two towels can dry at once.
place("wall");
width = 640;      // how wide it is
bars = 2;         // how many bars there are
apart = 85;       // how far apart the bars are
bar = 25;         // how thick the bars are
towel = 380;      // how wide the towels are
hang = 420;       // how far the towels hang down
holds(6, "wet towels", "bar");
t = 27; reach = 70 + (bars - 1)*apart; cols = ["#e8785a", "#f4f1ea", "#5a9e8f"];
for (s = [-1, 1]) piece("bracket", "hardwood", "#a9713b") translate([s*(width - t)/2, 0, hang]) rotate([90, 0, -90]) linear_extrude(t, center = true) offset(-14) offset(14) { translate([0, -60]) square([20, 120]); hull() { translate([0, -28]) square([10, 56]); translate([reach, 26*(bars - 1)]) circle(d = 52); } }
for (i = [0 : bars - 1]) translate([0, -70 - i*apart, hang + 26*i]) {
  piece("bar", "hardwood", "#c98f52") rotate([0, 90, 0]) cylinder(d = bar, h = width - 2*t + 24, center = true);
  piece("towel", "cloth", cols[i % 3]) translate([(i % 2 ? 1 : -1)*(width - 2*t - towel)*0.32, 0, 0]) rotate([90, 0, 90]) linear_extrude(towel, center = true) { difference() { circle(d = bar + 6); circle(d = bar); translate([-50, -100]) square([100, 100]); } translate([-bar/2 - 3, -hang + 26 + i*30]) square([3, hang - 26 - i*30]); translate([bar/2, -hang*0.7]) square([3, hang*0.7]); }
  piece("towel stripe", "cloth", i % 2 ? "#5a9e8f" : "#f4f1ea") translate([(i % 2 ? 1 : -1)*(width - 2*t - towel)*0.32, -bar/2 - 3 - 0.8, -hang + 90 + i*30]) cube([towel, 1.6, 34], center = true);
}
