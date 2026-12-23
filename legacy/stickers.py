"""Run python3 stickers.py https://your-site.tld after installing segno and playwright (Chromium)."""
from pathlib import Path
import sys
from urllib.parse import urlsplit
import segno
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
assets = root / 'assets'
url = sys.argv[1]
parts = urlsplit(url)
if parts.scheme != 'https' or not parts.hostname:
    raise SystemExit('Pass an https:// site URL')
proof = parts.hostname.endswith('.example')
qr = segno.make_qr(url, error='q')
qr.save(str(assets / 'pal-qr.svg'), border=4, light='white', scale=10)
robot = (assets / 'buddy.svg').read_text()
eyes = 'M246 217l48 48m0-48-48 48M379 265v-41h35v41'
heart = 'M244 232l12-12 14 12 14-12 12 12-26 28Z'
for name, face, color in [('heart', heart + heart.replace('244','371'), '#ff7992'),
                          ('happy', 'M245 254l25-25 25 25M372 254l25-25 25 25', '#ceff35')]:
    art = robot.replace(eyes, face).replace('#ceff35', color)
    (assets / f'pal-{name}.svg').write_text(art)

html = root / 'index.html'
text = html.read_text()
start = text.index('<p class="proof">') + len('<p class="proof">')
end = text.index('</p>', start)
label = 'PROOF ONLY · palware.example is a placeholder. The QR codes aren’t live yet.' if proof else 'Print at actual size and cut along the dotted lines.'
html.write_text(text[:start] + label + text[end:])
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.goto(html.as_uri())
    page.emulate_media(media='print')
    page.evaluate('document.querySelector(".sheet").append(...Array.from(document.querySelectorAll(".decal"), el => el.cloneNode(true)))')
    page.evaluate('Promise.all([...document.images].map(img => img.decode()))')
    page.evaluate('document.fonts.ready')
    page.pdf(path=str(assets / 'palware-stickers.pdf'), prefer_css_page_size=True, print_background=True)
    browser.close()
