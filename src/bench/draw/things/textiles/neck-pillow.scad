// Neck pillow
// also: travel pillow, u-shaped pillow, aeroplane pillow, neck cushion
// A fat horseshoe of soft filling that goes round the neck, so your head can rest while you travel. A popper joins the ends in front.
place("body");
wide = 320;       // how wide it is
fat = 105;        // how fat the pillow is
gap = 46;         // how far apart the ends are
high = 120;       // how high it is
stripe = 26;      // how wide the stripes are
cloth = 3;        // how thick the cloth is
R = (wide - fat)/2; f = fat/2; tall = high/fat; n = 40; s = 14; a0 = -90 + asin(min(0.9, (gap/2 + f*0.62)/R)); span = 360 - 2*(a0 + 90); teal = "#1f8a8c"; coral = "#ff7f50"; cream = "#fbf1dc";
/* A bent tube: fat at the back of the neck, a little thinner at the ends. */
function big(t) = f*(0.86 + 0.14*sin(180*t));
function ring(t, o) = let(a = a0 + span*t, w = big(t) + o) [for (k = [0 : s - 1]) let(b = k*360/s) [(R + w*cos(b))*cos(a), (R + w*cos(b))*sin(a)*1.06, (f + w*sin(b))*tall]];
faces = concat([[for (k = [s - 1 : -1 : 0]) k]], [for (i = [0 : n - 1], k = [0 : s - 1]) let(p = i*s, q = (k + 1)%s) [p + k, p + q, p + s + q, p + s + k]], [[for (k = [0 : s - 1]) n*s + k]]);
out = [for (i = [0 : n]) each ring(i/n, 0)]; in = [for (i = [0 : n]) each ring(i/n, -cloth)];
module end(t, o) let(a = a0 + span*t, w = big(t) + o) translate([R*cos(a), R*sin(a)*1.06, high/2]) scale([1, 1, tall]) sphere(r = w);
module all(o) { if (o < 0) polyhedron(in, faces); else polyhedron(out, faces); end(0, o); end(1, o); }
w = 57.3*stripe/R; mid = 90;
module sector(a, b) translate([0, 0, -9]) linear_extrude(3*fat) polygon([[0, 0], for (i = [0 : 10]) 2*wide*[cos(a + (b - a)*i/10), sin(a + (b - a)*i/10)]]);
piece("filling", "foam", "#fdfbf6") all(-cloth);
piece("cover", "fleece", teal) difference() { all(0); all(-cloth); sector(mid - 1.5*w, mid + 1.5*w); }
piece("stripe", "fleece", coral) difference() { intersection() { all(0); sector(mid - w/2, mid + w/2); } all(-cloth); }
for (m = [-1, 1]) piece("pale stripe", "fleece", cream) difference() { intersection() { all(0); sector(mid + m*w - w/2, mid + m*w + w/2); } all(-cloth); }
xe = R*cos(a0) - f*0.86; piece("joining strap", "canvas", coral) difference() { translate([-xe - 14, -R*1.06*cos(a0 + 90) - 0, high/2]) translate([0, -f*0.86 - 3, -9]) cube([2*xe + 28, 3, 18]); all(0); }
piece("popper", "bought", "#c9ced4") translate([0, -R*1.06*cos(a0 + 90) - f*0.86 - 3, high/2]) rotate([90, 0, 0]) cylinder(d = 12, h = 2.5);
