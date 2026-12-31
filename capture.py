"""Drives the real app in a phone-sized browser and saves the screens the video shows.
Usage: python howto/capture.py path/to/app/index.html"""
import base64, json, os, sys, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright
H = Path(__file__).resolve().parent; OUT = H / 'out'; SH = OUT / 'screens'; SH.mkdir(parents=True, exist_ok=True)
APP = Path(sys.argv[1]).read_text(encoding='utf-8')
PLACES = {'colombo': ('Colombo', 'Sri Lanka', 79.8612, 6.9271), 'kandy': ('Kandy', 'Sri Lanka', 80.6337, 7.2906),
          'ella': ('Ella', 'Sri Lanka', 81.0466, 6.8667), 'kuala lumpur': ('Kuala Lumpur', 'Malaysia', 101.6869, 3.139)}
def photon(route):  # fixed search answers, so every run shows the same places
    q = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['q'][0].lower()
    f = [{'properties': {'name': n, 'country': c}, 'geometry': {'coordinates': [lo, la]}} for k, (n, c, lo, la) in PLACES.items() if k.startswith(q)]
    route.fulfill(json={'features': f}, headers={'access-control-allow-origin': '*'})
meta = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 430, 'height': 670}, device_scale_factor=2, color_scheme='light', locale='en-GB')
    pg.route('https://app.local/', lambda r: r.fulfill(body=APP, content_type='text/html; charset=utf-8'))
    pg.route('https://photon.komoot.io/**', photon)
    if os.environ.get('VENDOR'):  # offline testing
        v = Path(os.environ['VENDOR'])
        pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=v / r.request.url.split('/')[-1], headers={'access-control-allow-origin': '*'}))
    pg.goto('https://app.local/', wait_until='load')
    pg.wait_for_function("document.getElementById('msg').textContent.startsWith('Add at least')", timeout=60000)
    def shot(name, sel, y=None):
        if y is None: pg.evaluate("s=>document.querySelector(s).scrollIntoView({block:'center'})", sel)
        else: pg.evaluate(f'scrollTo(0,{y})')
        pg.wait_for_timeout(120)
        r = pg.locator(sel).first.bounding_box()
        pg.screenshot(path=SH / f'{name}.jpg', quality=90)
        meta[name] = {'rect': [r['x'] / 430, r['y'] / 670, r['width'] / 430, r['height'] / 670]}
    def add(q):
        pg.fill('#q', q); pg.wait_for_selector('#hits button'); pg.click('#hits button'); pg.wait_for_timeout(150)
    shot('top', '#q', 0)
    for i, s in enumerate(['K', 'Kan', 'Kandy'], 1):
        pg.fill('#q', s); shot(f'type{i}', '#q', 0)
    pg.wait_for_selector('#hits button'); shot('hits', '#hits button', 0)
    pg.click('#hits button'); shot('one', '#list li')
    pg.evaluate("stops=[]; draw()")
    add('Colombo'); add('Kandy'); shot('two', '#list')
    add('Ella'); shot('three', '#list')
    add('Kuala Lumpur'); shot('four', '#list')
    rows = pg.locator('#list li')
    rows.nth(0).locator('input[type=date]').fill('2026-04-12'); rows.nth(0).locator('input[type=date]').dispatch_event('change')
    shot('date', '#list li:nth-child(1) input[type=date]')
    rows.nth(2).locator('select').select_option('train'); rows.nth(3).locator('select').select_option('plane')
    shot('by', '#list li:nth-child(3) select')
    shot('order1', '#list li:nth-child(3) button[aria-label="Move up"]')
    rows.nth(2).locator('button[aria-label="Move up"]').click()
    shot('order2', '#list li:nth-child(2) button[aria-label="Move up"]')
    rows.nth(1).locator('button[aria-label="Move down"]').click()
    shot('look1', '#style'); pg.select_option('#style', 'dark'); shot('look2', '#music'); pg.select_option('#style', 'vintage'); pg.evaluate('still()')
    pg.evaluate("document.getElementById('msg').textContent=''")
    shot('preview', '#preview')
    # frames of the real animation, drawn by the app itself
    n = 0
    for k in range(200):
        url, done = pg.evaluate("t=>{const d=frame(points(),t);const c=document.createElement('canvas');c.width=540;c.height=960;c.getContext('2d').drawImage(cv,0,0,540,960);return[c.toDataURL('image/jpeg',.85),d]}", k * 0.1)
        (SH / f'play{k:03}.jpg').write_bytes(base64.b64decode(url.split(',')[1])); n += 1
        if done: break
    meta['play'] = {'frames': n}
    pg.evaluate('still()'); shot('create', '#make')
    pg.click('#make')
    pg.wait_for_selector('#dl:not([hidden])', timeout=120000); shot('download', '#dl')
    b.close()
(OUT / 'screens.json').write_text(json.dumps(meta))
print('screens:', len(meta), 'animation frames:', n)
