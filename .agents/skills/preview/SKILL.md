---
name: preview
description: Preview the static Aura-Lab site offline.
---
Copy index.html, style.css, manifesto.txt and assets/ into a fresh subfolder of this thread’s pages folder using cp -R. No bundler, providers or fixtures. Run python3 .agents/skills/preview/check.py from the workspace root (Playwright Chromium) and verify the two-line headline and viewport widths. Show the folder with display.show_page dir and review the screenshot.
