// Pip A · flat pattern mock-up in mm. The paper fastener is not modelled.
angle = 15; // positive is clockwise, viewed from the front
part = "preview"; // preview, head or back
$fn = 64;
module panel(w, h, r, top) {
    difference() {
        translate([0,top-h/2]) linear_extrude(0.5)
            offset(r=r) square([w-2*r,h-2*r],center=true);
        translate([0,0,-1]) cylinder(h=3,d=3);
    }
}
if (part != "head") color("ivory") panel(120,140,6,40);
if (part != "back") color("yellowgreen")
    translate([0,0,part=="preview" ? 1 : 0]) rotate([0,0,part=="preview" ? -angle : 0]) panel(90,55,9,27.5);
