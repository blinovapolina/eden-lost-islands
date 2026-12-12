"""Optional offline smoke test. Requires Playwright and installed Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1280,'height':800})
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content((root/'EDEN_demo.html').read_text(),wait_until='load')
    page.click('#start')
    def tool(name):page.click(f'[data-tool="{name}"]')
    def cell(i):
        box=page.locator('#world').bounding_box();k=min(box['width']/960,box['height']/650)
        x=480+(i%6-i//6)*59.2;y=142+(i%6+i//6)*29.6
        page.mouse.click(box['x']+(box['width']-960*k)/2+x*k,box['y']+(box['height']-650*k)/2+y*k)
        page.wait_for_timeout(720)
    tool('water');cell(14);assert page.locator('#energy').inner_text()=='29'
    tool('moss');cell(13);assert page.locator('#energy').inner_text()=='27'
    tool('tree');cell(12);tool('flower');cell(18);assert page.locator('.goal.done').count()==3
    tool('shield');cell(13);tool('cross');page.click('[data-parent="0"]');page.click('[data-parent="1"]');page.click('#preview');page.click('#apply');page.click('[data-answer="0"]');page.click('#next')
    tool('wind');cell(13);page.click('#strong');page.click('[data-answer="0"]');page.click('#next')
    page.wait_for_selector('#stay');assert page.locator('.goal.done').count()==5
    page.click('#stay');assert not errors,errors
    print('PASS: first island, five goals, no JavaScript errors')
    browser.close()
