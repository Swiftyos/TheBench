from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch();p=b.new_page(reduced_motion='reduce');p.goto(Path('index.html').resolve().as_uri());p.evaluate('document.fonts.ready')
 for w in (320,390,768,1280,1600):
  p.set_viewport_size({'width':w,'height':850});print(w,p.evaluate('[document.body.scrollWidth,document.querySelector("h1").offsetHeight/parseFloat(getComputedStyle(document.querySelector("h1")).lineHeight)]'))
  if w==390:
   p.click('button');p.click('nav a[href="#manifesto"]');assert p.url.endswith('#manifesto');p.click('summary');assert p.locator('details[open]').count()==1;p.click('footer a')
