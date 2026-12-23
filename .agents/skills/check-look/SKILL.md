---
name: check-look
description: Judge the Bench's 3D designs and screens by eye, with real pictures. Use after changing geometry, materials, lighting, layout, wording or styles, or when a design "looks wrong". Tests can't see any of this.
---
# Check how it looks

1. **Start the page:** `npm run dev -- --port <a free port>`. Leave other sessions' servers alone.
2. **Open the page that shows it:**

   | Page | Shows |
   | --- | --- |
   | `/bench.html` | The Bench itself |
   | `/tests/look/real.html?id=ready:robot-dog&w=1200&h=800` | One design, in the app's own view |
   | `/tests/look/index.html?f=drone&n=0` | A sheet of one family |
   | `/tests/look/places.html?p=flat,field&f=drone` | The places designs are tested in |

   The first lines of each `.ts` file in `tests/look/` list its other settings.
3. **Look at the picture itself.** Don't judge from the code. Take several sides, a close-up, and Take apart.
4. **Look for:**
   - parts that float, cross or have no way of being fixed on
   - proportions a real one wouldn't have, and hands, wheels or screws at the wrong scale
   - flicker, missing faces and wrong shadows
   - text that's cut off, overlaps or is hard to read
5. **Try the screens as a person would:** narrow and wide, by keyboard alone, with nothing in it yet, while it's working, and when something fails.
6. **Read every word on it.** It should make sense to somebody who has never built anything, and never claim more than was checked.

Report with before and after pictures from the same side. Say what you didn't look at.
