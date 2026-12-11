"""Browser test: plays Freightline through the UI on a phone-sized viewport and fails on any page error.
Usage: python3 tests/ui_test.py [index.html] [screenshot-dir]
"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright

page_path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'index.html').resolve()
shots = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/fl-shots'); shots.mkdir(parents=True, exist_ok=True)
errors = []

def play(page, scn, seed, weeks, tag, snap=False):
    page.goto(page_path.as_uri())
    page.evaluate('localStorage.clear()')
    page.reload()
    if snap: page.screenshot(path=str(shots / f'{tag}-start.png'), full_page=False)
    page.fill('#seed', str(seed))
    page.click(f'[data-a="start"][data-id="{scn}"]')
    for w in range(weeks):
        # modals first
        for _ in range(4):
            if page.locator('[data-a="choose"]').count():
                if snap and w < 30: page.screenshot(path=str(shots / f'{tag}-event-w{w}.png'))
                page.locator('[data-a="choose"]').nth(w % 2).click()
            elif page.locator('[data-a="closereview"]').count():
                if snap: page.screenshot(path=str(shots / f'{tag}-review-w{w}.png'))
                page.click('[data-a="closereview"]')
            else:
                break
        if page.locator('[data-a="menu"]').count() and page.locator('.modal').count():
            break
        if w == 1 and page.locator('[data-a="opendc"]').count() == 0:
            page.click('[data-a="tab"][data-t="network"]')
            if page.locator('[data-a="opendc"]').count():
                page.locator('[data-a="opendc"]').first.click()
                page.locator('[data-a="contract"][data-c="mm"][data-d="1"]').click()
                page.locator('[data-a="contract"][data-c="jet"][data-d="10"]').click()
                if snap: page.screenshot(path=str(shots / f'{tag}-network.png'), full_page=True)
                if page.locator('[data-a="sheet"][data-s="stock"]').count():
                    page.locator('[data-a="sheet"][data-s="stock"]').first.click()
                    if snap: page.screenshot(path=str(shots / f'{tag}-stock.png'))
                    btn = page.locator('.sheet [data-a="dostock"]')
                    if btn.count(): btn.first.click()
                    else: page.click('.sheet .x')
            page.click('[data-a="tab"][data-t="orders"]')
        # book every open order: first on-time option, else first bookable
        for _ in range(30):
            cards = page.locator('[data-a="book"]')
            if not cards.count(): break
            cards.first.click()
            if snap and w == 0: page.screenshot(path=str(shots / f'{tag}-book.png'), full_page=False)
            opts = page.locator('.sheet .opt:not(.dis)')
            pick = None
            for i in range(opts.count()):
                if opts.nth(i).locator('.row .pos').count():
                    pick = opts.nth(i)  # keep the last (slowest, usually cheapest) on-time option
            if pick is None and opts.count(): pick = opts.first
            if pick is None:
                page.click('.sheet .x'); break
            pick.locator('[data-a="dobook"]').click()
        if snap and w in (0, 3):
            page.screenshot(path=str(shots / f'{tag}-orders-w{w}.png'), full_page=True)
            for t in ('map', 'ships', 'score'):
                page.click(f'[data-a="tab"][data-t="{t}"]')
                page.screenshot(path=str(shots / f'{tag}-{t}-w{w}.png'), full_page=True)
            if page.locator('.ship').count():
                page.click('[data-a="tab"][data-t="map"]')
                page.locator('.ship .hit').first.click(force=True)
                page.screenshot(path=str(shots / f'{tag}-shipsheet-w{w}.png'))
                page.click('.sheet .x')
            page.click('[data-a="tab"][data-t="orders"]')
        if page.locator('[data-a="end"]').count():
            page.click('[data-a="end"]')
        else:
            break
    if snap: page.screenshot(path=str(shots / f'{tag}-end.png'))
    return page.locator('.modal .scorebig b').inner_text() if page.locator('.modal .scorebig b').count() else None

with sync_playwright() as p:
    b = p.chromium.launch()
    for scheme in ('light', 'dark'):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme=scheme)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        if scheme == 'light':
            for scn, weeks in ((1, 8), (3, 16), (6, 16), (4, 12), (2, 16), (5, 26), (7, 52)):
                score = play(page, scn, 4242, weeks, f's{scn}', snap=scn in (1, 7, 3))
                print(f'scenario {scn}: final score {score}')
            # settings sheet + reload persistence
            page.click('[data-a="again"]')
            page.click('[data-a="sheet"][data-s="settings"]')
            page.screenshot(path=str(shots / 'settings.png'))
            page.reload()
            assert page.locator('[data-a="continue"]').count() == 1, 'continue button after reload'
            page.click('[data-a="continue"]')
        else:
            play(page, 7, 99, 5, 'dark', snap=True)
        ctx.close()
    # desktop
    ctx = b.new_context(viewport={'width': 1280, 'height': 860})
    page = ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
    play(page, 7, 7, 4, 'desk', snap=True)
    b.close()

print('errors:', errors if errors else 'none')
sys.exit(1 if errors else 0)
