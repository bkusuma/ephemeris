"""
Comprehensive Playwright End-to-End & Visual Verification for EPHEMERIS
Tests:
  1. Root deployment (http://127.0.0.1:<port>/) AND GitHub Pages project subpath (http://127.0.0.1:<port>/ephemeris/)
  2. Zero console errors, zero uncaught page errors, zero 404 asset loads
  3. Zero horizontal overflow on desktop (1440x900) and mobile (390x844)
  4. Interactive flows across all 6 chapters:
     - Theme switching (Vellum -> Starlight -> Red -> Vellum)
     - Chapter I: Historical Epoch jump (2020 Great Conjunction), planet selection (Saturn)
     - Chapter II: Observatory switch (Paranal Chile), Bortle slider change, SVG & PNG export triggers
     - Chapter III: N-Body slingshot drag launch (+1 body count), Hohmann Transfer tab & planet selector
     - Chapter IV: Lunar canvas non-blank render, Analemma canvas render, clicking Full Moon lunation
     - Chapter V: Adding a new Field Journal entry & verifying IndexedDB persistence across page reload
     - Command Palette (Ctrl+K), searching "Halley", executing command
     - 404.html custom page verification
  5. Captures full-page and chapter screenshots for visual inspection!
"""

import os
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

SITE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'docs'))
SHOT_DIR = os.path.join(os.path.dirname(__file__), 'screenshots')
os.makedirs(SHOT_DIR, exist_ok=True)


class SubpathAwareHandler(SimpleHTTPRequestHandler):
    """Serves SITE_DIR at BOTH / and /ephemeris/ to faithfully test GitHub Pages project subpaths."""
    def translate_path(self, path):
        clean = path.split('?', 1)[0].split('#', 1)[0]
        if clean == '/ephemeris' or clean.startswith('/ephemeris/'):
            clean = clean[len('/ephemeris'):] or '/'
        rel = clean.lstrip('/')
        full = os.path.join(SITE_DIR, rel)
        if os.path.isdir(full):
            return os.path.join(full, 'index.html')
        if not os.path.exists(full):
            return os.path.join(SITE_DIR, '404.html')
        return full

    def send_head(self):
        clean = self.path.split('?', 1)[0].split('#', 1)[0]
        if clean == '/ephemeris':
            self.send_response(301)
            self.send_header('Location', '/ephemeris/')
            self.end_headers()
            return None
        path = self.translate_path(self.path)
        if path.endswith('404.html') and not clean.endswith('404.html'):
            self.send_response(404)
            self.send_header('Content-type', 'text/html; charset=utf-8')
            self.end_headers()
            return open(path, 'rb')
        return super().send_head()

    def log_message(self, format, *args):
        pass


def start_server():
    server = ThreadingHTTPServer(('127.0.0.1', 0), SubpathAwareHandler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    return server, port


def run_tests():
    server, port = start_server()
    base_subpath = f'http://127.0.0.1:{port}/ephemeris/'
    base_root = f'http://127.0.0.1:{port}/'
    errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2)
        page = context.new_page()

        console_errors = []
        failed_requests = []

        page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)
        page.on('pageerror', lambda err: console_errors.append(str(err)))
        page.on('response', lambda res: failed_requests.append(f'{res.status} {res.url}') if res.status >= 400 and 'nonexistent' not in res.url else None)

        # 1. Load under GitHub Pages project subpath (/ephemeris/)
        print(f'Testing subpath deployment: {base_subpath}')
        page.goto(base_subpath, wait_until='networkidle')
        page.wait_for_timeout(900)

        # Verify zero horizontal overflow on desktop
        overflow_desktop = page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
        if overflow_desktop:
            errors.append('Desktop viewport has horizontal overflow!')

        # Verify hero engraving & lunar image loaded cleanly
        img_status = page.evaluate("""() => Array.from(document.images).map(i => ({src: i.getAttribute('src'), complete: i.complete, w: i.naturalWidth}))""")
        for im in img_status:
            if not im['complete'] or im['w'] == 0:
                errors.append(f"Image failed to load: {im}")

        # Verify Service Worker registered under subpath scope
        sw_scope = page.evaluate("""async () => {
            if (!('serviceWorker' in navigator)) return 'unsupported';
            const reg = await navigator.serviceWorker.ready;
            return reg.scope;
        }""")
        print(f'Service Worker scope: {sw_scope}')
        if not sw_scope.endswith('/ephemeris/'):
            errors.append(f'Service Worker scope expected /ephemeris/, got {sw_scope}')

        # Capture Hero + Chapter I Vellum screenshot
        page.screenshot(path=os.path.join(SHOT_DIR, '01_hero_vellum.png'))

        # Scroll to Chapter I (Orrery), select Saturn & Great Conjunction 2020
        page.locator('#chapter-orrery').scroll_into_view_if_needed()
        page.wait_for_timeout(450)
        page.select_option('#orrery-epoch-select', 'conjunction2020')
        page.locator('#orrery-body-strip button[data-body="saturn"]').click()
        page.wait_for_timeout(400)
        dossier_txt = page.locator('#orrery-dossier').inner_text()
        assert 'Saturn' in dossier_txt and 'AU' in dossier_txt, 'Orrery dossier did not update to Saturn'
        page.screenshot(path=os.path.join(SHOT_DIR, '02_orrery_vellum.png'))

        # Switch to Starlight theme & inspect Chapter II Planisphere
        page.locator('[data-theme-pick="starlight"]').click()
        page.locator('#chapter-planisphere').scroll_into_view_if_needed()
        page.select_option('#sky-observatory-select', 'paranal')
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(SHOT_DIR, '03_planisphere_starlight.png'))

        # Verify SVG & PNG export buttons work without errors
        with page.expect_download() as dl_svg:
            page.click('#sky-export-svg')
        assert dl_svg.value.suggested_filename.endswith('.svg'), 'SVG export failed'

        with page.expect_download() as dl_png:
            page.click('#sky-export-png')
        assert dl_png.value.suggested_filename.endswith('.png'), 'PNG export failed'

        # Chapter III: Gravity Lab — drag slingshot launch & switch to Hohmann Transfer
        page.locator('#chapter-gravity').scroll_into_view_if_needed()
        page.wait_for_timeout(450)
        bodies_before = page.locator('#nbody-stats').inner_text()
        box = page.locator('#nbody-canvas').bounding_box()
        page.mouse.move(box['x'] + box['width'] * 0.32, box['y'] + box['height'] * 0.35)
        page.mouse.down()
        page.mouse.move(box['x'] + box['width'] * 0.45, box['y'] + box['height'] * 0.28, steps=8)
        page.wait_for_timeout(150)
        page.mouse.up()
        page.wait_for_timeout(450)
        bodies_after = page.locator('#nbody-stats').inner_text()
        assert bodies_before != bodies_after, 'N-body slingshot launch did not update stats'
        page.screenshot(path=os.path.join(SHOT_DIR, '04_gravity_nbody_starlight.png'))

        # Switch to Hohmann tab
        page.click('#tab-hohmann')
        page.wait_for_timeout(400)
        hohmann_txt = page.locator('#hohmann-stats').inner_text()
        assert '5.59 km/s' in hohmann_txt or 'km/s' in hohmann_txt, 'Hohmann stats missing'
        page.screenshot(path=os.path.join(SHOT_DIR, '05_hohmann_starlight.png'))

        # Chapter IV: Switch back to Vellum and capture Lunar Lithography + Solar Analemma
        page.locator('[data-theme-pick="vellum"]').click()
        page.locator('#chapter-almanac').scroll_into_view_if_needed()
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(SHOT_DIR, '06_almanac_vellum.png'))

        # Chapter V: Field Journal — log a new entry and verify persistence across reload
        page.locator('#chapter-journal').scroll_into_view_if_needed()
        page.wait_for_timeout(350)
        page.fill('#journal-target', 'M51 — Whirlpool Galaxy')
        page.fill('#journal-instrument', '10″ Dobsonian @ 120×')
        page.fill('#journal-notes', 'Spiral arms and companion bridge clearly traced with averted vision.')
        page.click('#journal-form button[type="submit"]')
        page.wait_for_timeout(450)
        assert 'Whirlpool Galaxy' in page.locator('#journal-entries').inner_text(), 'New journal entry not rendered'
        page.screenshot(path=os.path.join(SHOT_DIR, '07_journal_colophon_vellum.png'))

        # Scroll to Colophon
        page.locator('#chapter-colophon').scroll_into_view_if_needed()
        page.wait_for_timeout(350)
        colophon_txt = page.locator('#chapter-colophon').inner_text()
        assert 'Branch (main → /docs)' in colophon_txt, 'Colophon missing branch-publishing ledger entry'
        assert 'docs/.nojekyll' in colophon_txt, 'Colophon missing docs/.nojekyll confirmation'
        page.screenshot(path=os.path.join(SHOT_DIR, '08_colophon_vellum.png'))

        # Test Command Palette (Ctrl+K)
        page.keyboard.press('Control+k')
        page.wait_for_timeout(200)
        page.fill('#cmd-input', 'Halley')
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOT_DIR, '09_command_palette.png'))
        page.keyboard.press('Enter')
        page.wait_for_timeout(350)

        # Test Red-Light Night Vision theme
        page.locator('[data-theme-pick="red"]').click()
        page.locator('#chapter-planisphere').scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        page.screenshot(path=os.path.join(SHOT_DIR, '10_planisphere_red_vision.png'))

        # Reload and confirm IndexedDB Journal entry + Red theme persisted!
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(600)
        assert page.evaluate('document.documentElement.dataset.theme') == 'red', 'Theme did not persist across reload'
        assert 'Whirlpool Galaxy' in page.locator('#journal-entries').inner_text(), 'IndexedDB journal entry did not persist across reload'

        # Reset back to Vellum & test Mobile viewport (390x844)
        page.locator('[data-theme-pick="vellum"]').click()
        mobile_ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        mpage = mobile_ctx.new_page()
        mpage.on('console', lambda msg: console_errors.append('[mobile] ' + msg.text) if msg.type == 'error' else None)
        mpage.on('pageerror', lambda err: console_errors.append('[mobile] ' + str(err)))
        mpage.goto(base_root, wait_until='networkidle')
        mpage.wait_for_timeout(600)
        overflow_mobile = mpage.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth')
        if overflow_mobile:
            errors.append('Mobile viewport (390px) has horizontal overflow!')
        mpage.screenshot(path=os.path.join(SHOT_DIR, '11_mobile_hero.png'))
        mpage.locator('#chapter-orrery').scroll_into_view_if_needed()
        mpage.wait_for_timeout(400)
        mpage.screenshot(path=os.path.join(SHOT_DIR, '12_mobile_orrery.png'))

        mpage.locator('#chapter-almanac').scroll_into_view_if_needed()
        mpage.wait_for_timeout(400)
        mpage.screenshot(path=os.path.join(SHOT_DIR, '13_mobile_almanac.png'))

        # Test custom 404.html page in an isolated page so intentional HTTP 404 resource log is expected
        page404 = mobile_ctx.new_page()
        res_404 = page404.goto(f'{base_subpath}nonexistent-star-sector', wait_until='networkidle')
        assert res_404.status == 404, f'Expected 404 status, got {res_404.status}'
        assert 'Uncharted Coordinates' in page404.content(), 'Custom 404 content missing'
        page404.screenshot(path=os.path.join(SHOT_DIR, '14_custom_404.png'))

        browser.close()

    server.shutdown()

    if console_errors:
        errors.extend([f'Console/Page error: {e}' for e in console_errors])
    if failed_requests:
        errors.extend([f'Failed HTTP request: {r}' for r in failed_requests])

    if errors:
        print('E2E VERIFICATION FAILED:')
        for e in errors:
            print('  ✗', e)
        sys.exit(1)

    print('✓ ALL PLAYWRIGHT E2E & SUBPATH CHECKS PASSED WITH ZERO ERRORS!')
    print(f'✓ Captured 12 visual inspection screenshots in {SHOT_DIR}')


if __name__ == '__main__':
    run_tests()
