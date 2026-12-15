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
    ctx.route('https://tester947.github.io/**', lambda r: r.fulfill(content_type='text/html', body='page'))
    b = lambda name: page.get_by_role('button', name=name, exact=True)
    shot = lambda name: (page.wait_for_timeout(200), page.screenshot(path=str(out / f'{name}.png')))
    count = lambda css, n: page.wait_for_function(f"document.querySelectorAll('{css}').length === {n}")
    upright, sideways = {'width': 412, 'height': 839}, {'width': 915, 'height': 412}
    page.goto('http://localhost:4173')
    b('Short video').wait_for(); shot('home')
    b('Settings').click(); page.get_by_text('Google sign-in works in the Android app.').wait_for(); page.get_by_text('Version 1.0.0').wait_for(); shot('settings')
    page.get_by_text('Support: rmshm6@gmail.com').wait_for()
    for link, file in [('Privacy Policy', 'privacy'), ('Terms and Conditions', 'terms'), ('Delete account on the web', 'delete-account')]:
        with ctx.expect_page() as popup: b(link).click()
        popup.value.wait_for_url(f'**/{file}.html'); popup.value.close()
    # Profile: name, email and picture, kept after leaving.
    png = out / 'me.png'; page.screenshot(path=str(png))
    page.get_by_label('Name').fill('Asha'); page.get_by_label('Email').fill('asha@example.com'); b('Save profile').click()
    with page.expect_file_chooser() as chooser: b('Add picture').click()
    chooser.value.set_files(str(png)); b('Change picture').wait_for(); shot('profile')
    b('Back').click(); b('My profile').locator('img').wait_for(); b('Settings').click()
    assert page.get_by_label('Name').input_value() == 'Asha'
    b('Back').click()

    # Character studio: search, create step by step, change a ready-made one.
    b('Characters: choose, change or create').click(); shot('gallery')
    page.get_by_label('Search characters').fill('doctor'); count('.grid .char', 3)
    page.get_by_label('Search characters').fill('')
    b('Favourite Ravi').click(); b('♥ Favourites').click(); count('.grid .char', 2); b('All').click()
    b('＋ Create new').click(); shot('create')
    b('Child').click(); b('Next: Face ›').click(); b('heart').click() if False else page.locator('.studio-panel .thumb', has_text='Heart').click()
    for step, part in [('Eyes', 'Lashes'), ('Nose', 'Button'), ('Mouth', 'Teeth'), ('Hair', 'Pigtails'), ('Clothes', 'Dress'), ('Shoes', 'Sneakers'), ('Extras', 'Crown')]:
        b(step).click(); page.locator('.studio-panel .thumb', has_text=part).first.click()
    b('Undo').click(); b('Redo').click(); b('🎲 Random').click(); b('Reset').click(); b('Undo').click(); b('Undo').click()
    b('Hair').click(); shot('hair')
    # Move the face by button and by dragging it.
    b('Move').click(); b('Lips').click(); b('Down').click(); b('Bigger').click()
    box = page.get_by_label('Character preview').bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); page.mouse.down()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2 + 20, steps=5); page.mouse.up(); shot('move-face')
    b('Reset all').click(); b('Undo').click(); b('Hair').click()
    page.get_by_label('Character name').fill('Pihu'); b('Save').click()
    b('My characters (1)').click(); b('Options for Pihu').click(); b('📄 Duplicate').click()
    b('My characters (2)').click(); b('Options for Pihu copy').click(); b('🗑️ Delete').click()
    b('My characters (1)').wait_for(); b('All').click()
    page.get_by_role('button', name='Mimi Cat', exact=True).click(); b('Clothes').click(); shot('cat'); b('Back').last.click()
    b('Back').click()

    # A short video, edited upright.
    b('Short video').click(); b('Start blank').click()
    b('All / create').click(); page.get_by_role('button', name='Pihu', exact=True).last.click()
    b('Add').click(); page.locator('.panel .thumb', has_text='Ravi').click()
    b('wave').click(); b('Faces').click(); b('happy').click(); b('Adjust').click()
    b('Change look').click(); b('Extras').click(); page.locator('.studio-panel .thumb', has_text='Sun').click(); b('Save').click()
    b('Add').click(); b('Things').click(); b('Nature & places').click(); page.locator('.panel .thumb', has_text='tree').click()
    slider = page.get_by_label('Time'); slider.fill('3')
    stage = page.locator('#stage').bounding_box()
    at = lambda x, y: (stage['x'] + x / 720 * stage['width'], stage['y'] + y / 1280 * stage['height'])
    page.mouse.move(*at(360, 1000)); page.mouse.down(); page.mouse.move(*at(430, 950), steps=8); page.mouse.up()
    assert page.locator('.marks .key').count() == 2, 'drag made a keyframe'
    b('Undo').click(); b('Redo').click(); slider.fill('0'); shot('short')
    b('Sound').click(); b('● Record voice').click(); page.wait_for_timeout(1500); b('■ Stop recording').click()
    page.locator('.marks .voice').wait_for()
    for voice in ['Child', 'Young', 'Old age', 'Deep', 'Robot', 'Child']: b(voice).click()
    b('▶ Listen').click(); page.wait_for_timeout(300); b('■ Stop').click(); shot('voice')
    # Face page: move features on the animation screen, for the whole video and over time.
    b('Face').click(); close = page.get_by_label('Face close-up'); close.wait_for()
    b('Lips').click(); b('Down').click(); b('Eyes').click(); b('Bigger').click()
    box = close.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2 - 25, box['y'] + box['height'] / 2 - 10); page.mouse.down()
    page.mouse.move(box['x'] + box['width'] / 2 - 10, box['y'] + box['height'] / 2 - 10, steps=5); page.mouse.up()
    slider.fill('2'); slider.dispatch_event('change'); page.get_by_role('button', name='Animate at 2.0s').click(); b('Right').click(); b('Right').click()
    assert page.locator('.marks .key').count() >= 2, 'face movement made a keyframe'
    shot('face'); b('Reset all').click(); b('Undo').click(); slider.fill('0')
    b('Scene').click(); page.locator('.panel .thumb', has_text='school').click(); b('This scene').click(); page.get_by_label('Seconds').select_option('5')
    # Things: search, switch on, and drive across.
    b('Add').click(); b('Things').click(); b('Tech').click(); page.locator('.panel .thumb', has_text='television').click()
    b('on / open').click()
    b('Add').click(); page.get_by_label('Search things').fill('గుడి'); count('.panel .thumb', 3); shot('search')
    page.get_by_label('Search things').fill(''); b('Vehicles').click(); shot('vehicles')
    page.locator('.panel .thumb', has_text='auto').click(); b('shake').click(); shot('thing-actions')
    b('Back').click(); b('Video 1').wait_for() if False else b('Open Video 1').wait_for()
    page.reload(); b('Open Video 1').click()
    assert page.locator('.marks .voice').count() == 1, 'project survived reload'
    b('Export').click(); page.get_by_text('Free videos carry the ToonMaker watermark').wait_for()
    b('Make video').click(); b('Save / Share').wait_for(timeout=60000)
    page.get_by_text('with the ToonMaker watermark').wait_for()
    with page.expect_download() as d: b('Save / Share').click()
    video = out / ('short-' + d.value.suggested_filename); d.value.save_as(video)
    # The way to remove it: the Premium offer. A browser cannot buy, so Subscribe stays off.
    b('Remove watermark').click(); page.get_by_text('No ToonMaker watermark on exported videos').wait_for(); shot('premium-offer')
    assert page.get_by_role('button', name='Subscribe · ₹55 per month').is_disabled()
    page.get_by_text('charged to your Google Play account').wait_for()
    b('Close').last.click(); b('Close').click(); b('Back').click()
    page.get_by_role('button', name='Go Premium').wait_for()
    assert page.get_by_role('button', name='Go Premium').count() == 1
    assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--ad-space')").strip() in ('', '0px')

    # A landscape video: asks to turn the phone, then edits sideways.
    b('Landscape video').click(); b('Start with a sample story').click()
    page.locator('.rotate').wait_for(state='visible'); shot('rotate')
    page.set_viewport_size(sideways); page.locator('.rotate').wait_for(state='hidden')
    count('.scene:not(.add)', 2); slider.fill('3'); shot('wide')
    b('Add').click(); b('Words & stickers').click(); b('Caption').click(); page.get_by_label('Words').fill('A sunny day'); page.get_by_label('Words').press('Tab')
    b('Camera').click(); page.get_by_label('Zoom').fill('1.5')
    b('Sound').click(); page.get_by_text('Add music or a sound').click(); b('+ pop').click(); b('+ happy tune').click(); page.locator('.panel details').nth(2).wait_for()
    b('Add').click(); b('Characters').click(); b('All / create').click(); shot('wide-gallery'); page.get_by_role('button', name='Wizard', exact=True).last.click()
    page.get_by_text('More: posing and keyframes').wait_for() if False else None
    b('Adjust').click(); page.get_by_text('More: posing and keyframes').click(); page.get_by_label('Drag hands, feet and head').check(); shot('wide-adjust')
    b('Scene').click(); b('This scene').click(); b('Duplicate scene').click(); count('.scene:not(.add)', 3); b('Delete scene').click(); count('.scene:not(.add)', 2)
    b('Preview').click(); page.wait_for_timeout(800); shot('preview'); page.locator('#stage').click()
    b('Export').click(); b('Make video').click(); b('Save / Share').wait_for(timeout=60000)
    with page.expect_download() as d: b('Save / Share').click()
    wide = out / ('wide-' + d.value.suggested_filename); d.value.save_as(wide)
    b('Close').click(); b('Back').click()
    page.set_viewport_size(upright)
    b('Options for Video 2').click(); b('🗑️ Delete').click(); count('.card', 1); shot('home-after')
    # Settings, Free: shows the plan and the Premium button.
    b('Settings').click(); page.get_by_text('Free plan').wait_for(); b('Go Premium').first.wait_for(); shot('settings-free'); b('Back').click()
    # Premium: no watermark, no offers.
    page.evaluate("localStorage.setItem('premium', JSON.stringify({premium: true, at: Date.now()}))"); page.reload()
    assert page.get_by_role('button', name='Go Premium').count() == 0
    b('Settings').click(); page.get_by_text('Premium is active').wait_for(); shot('settings-premium'); b('Back').click()
    b('Open Video 1').click(); b('Export').click(); page.get_by_text('No watermark.').wait_for()
    b('Make video').click(); b('Save / Share').wait_for(timeout=60000)
    assert page.get_by_text('with the ToonMaker watermark').count() == 0 and page.get_by_role('button', name='Remove watermark').count() == 0
    with page.expect_download() as d: b('Save / Share').click()
    clean = out / ('premium-' + d.value.suggested_filename); d.value.save_as(clean)
    b('Close').click(); b('Back').click()
    # An expired answer is not believed: Free again after the offline week.
    page.evaluate("localStorage.setItem('premium', JSON.stringify({premium: true, at: Date.now() - 8 * 86400000}))"); page.reload()
    assert page.get_by_role('button', name='Go Premium').count() == 1
    # The two videos at the same moment differ only where the mark is.
    import subprocess; from PIL import Image, ImageChops, ImageStat
    def still(v):
        png = out / (v.name + '.png')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(v), '-ss', '2', '-frames:v', '1', str(png)], check=True)
        return Image.open(png).convert('RGB')
    free_frame, clean_frame = still(video), still(clean)
    W, H = free_frame.size
    def change(box): return sum(ImageStat.Stat(ImageChops.difference(free_frame.crop(box), clean_frame.crop(box))).mean) / 3
    mark, control = change((int(W * .45), int(H * .86), W, H)), change((0, int(H * .9), int(W * .3), H))
    print('watermark change', round(mark, 1), 'elsewhere', round(control, 1))
    assert mark > 4 and mark > 3 * control, 'the Free video has the mark and the Premium one does not'
    free_frame.crop((int(W * .4), int(H * .8), W, H)).save(out / 'watermark-crop.png')
    # The AI helper with simple requests (a browser has no model): preview, apply, one-step undo.
    b('Short video').click(); b('Start blank').click(); b('AI helper').click()
    page.get_by_label('What should happen?').fill('Add a rabbit in a garden, make it jump three times and look happy')
    b('Show the changes').click(); page.locator('.ai .result li').first.wait_for(); shot('ai-preview')
    b('Apply').click(); page.locator('.sheet').wait_for(state='detached')
    assert page.locator('.marks .key').count() >= 2, 'the rabbit has keyframes'
    shot('ai-applied'); b('Undo').click(); count('.marks .key', 0); b('Back').click()

    print('videos', video.stat().st_size, wide.stat().st_size)
    print('errors', errors)
    assert not errors
    browser.close()
