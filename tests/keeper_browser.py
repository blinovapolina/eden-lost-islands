"""Browser acceptance for the first island and the Keeper's Journal."""
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

url = sys.argv[1]
screenshots = Path(sys.argv[2]) if len(sys.argv) > 2 else None
save_key = "eden-keeper-v1"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1366, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.goto(url)
    assert response is None or response.ok

    def button(name):
        return page.locator(f"#{name}")

    def save():
        return page.evaluate("key => JSON.parse(localStorage.getItem(key))", save_key)

    def choose(name):
        page.locator(f'[data-tool="{name}"]').click()

    def cell(index):
        box = button("world").bounding_box()
        scale = min(box["width"] / 960, box["height"] / 650)
        row, column = divmod(index, 6)
        page.mouse.click(
            box["x"] + (box["width"] - 960 * scale) / 2 + (480 + (column - row) * 59.2) * scale,
            box["y"] + (box["height"] - 650 * scale) / 2 + (142 + (column + row) * 29.6) * scale,
        )

    button("menuHelp").click()
    expect(button("dialog")).to_contain_text("Как играть")
    button("cancel").click()
    button("start").click()
    expect(button("cinematic")).to_be_visible()
    expect(button("introText")).to_contain_text("остров затих")
    button("skipIntro").click()
    cell(14)
    expect(button("goals")).to_contain_text("Верни лягушку")
    cell(13)
    expect(button("journal")).to_contain_text("новое")
    button("journal").click()
    expect(button("dialog")).to_contain_text("Наблюдение")
    button("record").click()
    expect(button("dialog")).to_contain_text("РОСА 1")
    button("fieldNote").fill("Лягушка у каменного берега.")
    button("photo").click()
    button("capture").click()
    expect(button("fieldPhoto")).to_be_visible()
    if screenshots:
        page.screenshot(path=screenshots / "EDEN_keeper_journal.png")
    button("pageNext").click()
    expect(button("dialog")).to_contain_text("Кролик")
    button("pageBack").click()
    expect(button("record")).to_have_count(0)
    button("cancel").click()
    button("pond").click()
    assert save()["keeper"]["pondRestored"]
    page.reload()
    button("continue").click()
    expect(button("cinematic")).to_be_hidden()
    button("journal").click()
    expect(button("fieldNote")).to_have_value("Лягушка у каменного берега.")
    expect(button("fieldPhoto")).to_be_visible()
    expect(button("dialog")).to_contain_text("РОСА 0")
    button("cancel").click()

    for name, index, energy in (("tree", 12, "23"), ("flower", 18, "21")):
        choose(name)
        cell(index)
        expect(button("energy")).to_have_text(energy)

    choose("shield")
    cell(13)
    choose("cross")
    page.locator('[data-parent="0"]').click()
    page.locator('[data-parent="1"]').click()
    button("preview").click()
    button("apply").click()
    expect(button("magic")).to_have_text("4")
    before = save()
    assert before["crossed"] and before["locks"] == [13] and before["map"][13] == 1
    cell(13)
    button("strong").click()
    expect(button("dialog")).to_contain_text("Что изменит ветер")
    assert save()["map"] == before["map"] and save()["magic"] == before["magic"]
    button("applyWind").click()
    expect(button("dialog")).to_contain_text("Остров ожил!")
    after = save()
    assert after["windUsed"] and after["map"] != before["map"] and after["map"][13] == 1
    assert after["keeper"]["book"]["frog"]["recorded"]
    assert after["keeper"]["pondRestored"] and after["magic"] == 3
    button("stay").click()
    if screenshots:
        page.screenshot(path=screenshots / "EDEN_keeper_island.png")
    assert not errors, errors
    print("PASS:", url, "интро, дневник, заметка, снимок, роса, заводь, перезагрузка, GA → SA → победа")

