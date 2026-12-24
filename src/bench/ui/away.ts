// Whether anybody's there. A page left open by itself has no business keeping the Mac busy, so whatever runs all the time asks here first.
let last = 0; const here = () => { last = performance.now(); };
if (typeof window !== "undefined") for (const x of ["pointermove", "pointerdown", "keydown", "wheel", "focus"]) addEventListener(x, here, { passive: true, capture: true });
/** Milliseconds since somebody last moved, pressed or came back to something. */
export const quietFor = () => performance.now() - last;
