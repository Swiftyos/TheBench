# Nominal studies only
T2: conservative rectangle on 121 angles at 0.25° increments. Both projected half-extents increase with absolute angle in this range. Limits: positive top and side; minima 5.7902 and 9.4158 mm. FreeCAD also checks seven plate/face poses and all neutral solid pairs for positive intersection volume. No fastener or harness contact study.

loads.py: inverse dynamics using cubic smoothstep like the sketch, 0.7 s ramp. For a radial mass envelope 54 mm, I ≤ m r²; peak acceleration 6 × (π/12)/0.7². Sum absolute gravity and acceleration terms as a conservative screen. Check analytical peak against 20/10/5 ms grids to 1e-10 N m. At 20 g and 5 mm offset all give 0.00116796 N m. Peak speed 32.117/32.143/32.143 deg/s. At 30 g, 10 mm: 0.00322344 N m. This is an imposed trajectory, not measured servo tracking. No impact, friction, backlash, current limit or saturation modeled. Confirm with instrumented fixture.

T9 R7: C model.py predicts exactly 4 mm more top allowance than B at unchanged angles. Worst case after a 2 mm upward error: 3.7902 mm, 0.7902 mm above target. The R2 ±1° physical tolerance is not part of R7. No simultaneous dimensional errors or contact model.
