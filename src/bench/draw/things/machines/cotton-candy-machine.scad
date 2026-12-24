// Cotton candy machine
// also: candy floss machine, candyfloss maker, spun sugar machine
// Sugar melts in the hot spinning head and flies out through tiny holes as threads. Turn a paper cone round the bowl and the threads wind on as a cloud.
place("desk");
bowl = 440;       // how wide the bowl is
rim = 120;        // how high the bowl is
width = 320;      // how wide the box is
high = 170;       // how high the box is
head = 110;       // how wide the spinning head is
cloud = 170;      // how wide the cloud of candy is
w = 9; pink = "#ff8fc4"; hot = "#ff4f9a"; white = "#fdf7fb"; steel = "#d3d7dc"; dark = "#26282c"; mint = "#6fd8c8"; zb = high + 8; xc = bowl/2 + cloud*0.52 + 10; hc = 210;
for (s = [-1, 1]) { piece("side", "plywood", pink) translate([s*(width - w)/2, 0, high/2 - w/2]) cube([w, width, high - w], center = true); piece("front", "plywood", pink) translate([0, s*(width - w)/2, high/2 - w/2]) cube([width - 2*w, w, high - w], center = true); }
piece("top", "plywood", white) translate([0, 0, high - w/2]) difference() { cube([width, width, w], center = true); cylinder(d = 44, h = 40, center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*(width/2 - 34), y*(width/2 - 34), -14]) cylinder(d = 36, h = 14);
piece("bowl", "bought", steel) translate([0, 0, high]) rotate_extrude() polygon([[24, 0], [bowl*0.36, 0], [bowl*0.46, 20], [bowl/2 - 6, rim - 6], [bowl/2 + 4, rim - 4], [bowl/2 + 4, rim], [bowl/2 - 8, rim], [bowl*0.46 - 4, 24], [bowl*0.36 - 2, 3], [24, 3]]);
turns([0, 0, 0], [0, 0, 1]) { piece("spinning head", "bought", steel) translate([0, 0, high + 22]) difference() { union() { cylinder(d = head, h = 8); cylinder(d = head - 8, h = 46); translate([0, 0, 40]) cylinder(d1 = head, d2 = head*0.7, h = 14); } for (a = [0 : 15 : 165]) rotate(a) translate([0, 0, 24]) cube([head*2, 4, 22], center = true); translate([0, 0, 48]) cylinder(d = head*0.44, h = 20); }
  piece("heater", "bought", "#ff7a3c") translate([0, 0, high + 30]) cylinder(d = head - 30, h = 14); }
piece("motor", "bought", dark) translate([0, 0, high - 74]) { cylinder(d = 60, h = 65); cylinder(d = 10, h = 98); translate([0, 0, 65 - 6]) cylinder(d = 90, h = 6); }
piece("cone shelf", "plywood", white) translate([width/2, -70, high*0.6]) cube([xc - width/2 + 40, 140, w]);
piece("shelf bracket", "plywood", hot) for (y = [-54, 54]) translate([width/2, y, high*0.6]) rotate([90, 0, 0]) linear_extrude(w, center = true) polygon([[0, 0], [xc - width/2, 0], [0, -high*0.5]]);
for (y = [-1, 1]) piece("paper cone", "paper", y < 0 ? mint : white) translate([xc, y*40, high*0.6 - 34]) difference() { cylinder(d1 = 8, d2 = 44, h = hc); translate([0, 0, 6]) cylinder(d1 = 5, d2 = 41, h = hc); }
piece("cone ring", "bought", hot) for (y = [-1, 1]) translate([xc, y*40, high*0.6 + w]) difference() { cylinder(d = 36, h = 8); cylinder(d = 17, h = 40, center = true); }
piece("candy cloud", "bought", "#ffb8dc") translate([xc, -40, high*0.6 - 34 + hc]) { sphere(d = cloud*0.7); for (i = [0 : 26]) let (z = 1 - 2*(i + 0.5)/27, r = sqrt(1 - z*z), a = i*137.5) translate(cloud*0.3*[r*cos(a), r*sin(a), z*1.16 + 0.1]) sphere(d = cloud*(0.3 + (i*5 % 7)*0.016), $fn = 14); }
piece("sign", "paper", hot) translate([0, -width/2, high*0.56]) rotate([90, 0, 0]) linear_extrude(1) { translate([0, 6]) text("COTTON", size = width*0.13, halign = "center"); translate([0, -width*0.13 - 4]) text("CANDY", size = width*0.13, halign = "center"); }
piece("knob", "bought", mint) translate([width*0.3, -width/2, high*0.2]) rotate([90, 0, 0]) cylinder(d = 32, h = 18);
piece("switch", "bought", "#35c46a") translate([-width*0.3, -width/2 - 3, high*0.2]) cube([34, 6, 20], center = true);
