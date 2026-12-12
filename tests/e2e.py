"""Phone-sized run through the whole app. Start `npx vite preview --port 4173` first."""
import sys, pathlib
from playwright.sync_api import sync_playwright

out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
    ctx = browser.new_context(**p.devices['Pixel 7'], accept_downloads=True, permissions=['microphone'])
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('dialog', lambda d: (errors.append('dialog: ' + d.message) if d.type == 'alert' else None, d.accept()))
    b = lambda name: page.get_by_role('button', name=name, exact=True)
    page.goto('http://localhost:4173')
    b('+ New cartoon').click()
    b('Ravi').click(); b('Meena').click(); b('tree').click()
    stage = page.locator('#stage').bounding_box()
    at = lambda x, y: (stage['x'] + x / 720 * stage['width'], stage['y'] + y / 1280 * stage['height'])
    slider = page.get_by_label('Time')
    slider.fill('3')
    page.mouse.move(*at(130, 900)); page.mouse.down(); page.mouse.move(*at(420, 950), steps=8); page.mouse.up()
    b('Pose').click(); b('wave').click()
    assert page.locator('.marks .key').count() == 2, 'drag made a keyframe'
    b('Undo').click(); b('Redo').click()
    slider.fill('0')
    b('Voice').click(); b('● Record').click(); page.wait_for_timeout(2000); b('■ Stop recording').click()
    page.locator('.marks .voice').wait_for()
    b('Scene').click(); page.get_by_label('Seconds').select_option('5'); b('beach').click()
    slider.fill('1'); page.screenshot(path=str(out / 'editor.png'))
    b('Play').click(); page.wait_for_timeout(1500); b('Play').click()
    b('‹ Back').click(); b('Copy').click()
    page.wait_for_function("document.querySelectorAll('.card').length === 2")
    page.reload(); page.locator('.card').first.wait_for()
    page.screenshot(path=str(out / 'home.png'))
    b('Open').first.click()
    assert page.locator('.marks .voice').count() == 1, 'project survived reload'
    b('Export').click(); b('Save / Share').wait_for(timeout=30000)
    with page.expect_download() as d: b('Save / Share').click()
    video = out / d.value.suggested_filename; d.value.save_as(video)
    b('Close').click(); b('‹ Back').click(); b('Delete').first.click()
    page.wait_for_function("document.querySelectorAll('.card').length === 1")
    print('video', video, video.stat().st_size)
    print('errors', errors)
    assert not errors
    browser.close()
