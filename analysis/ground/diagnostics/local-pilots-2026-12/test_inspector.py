import os
from pathlib import Path

from playwright.sync_api import sync_playwright

out = Path(__file__).parent
edge = Path(os.environ["ProgramFiles(x86)"]) / "Microsoft/Edge/Application/msedge.exe"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=edge)
    page = browser.new_page(viewport={"width": 1180, "height": 960})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((out / "tag-qa.html").as_uri())
    assert page.locator("#frame option").count() == 7
    assert page.locator("#image").evaluate("(el) => el.complete && el.naturalWidth > 0")
    assert page.locator("#overlay rect").count() == 252
    page.locator("#label").select_option("tram")
    n = page.locator("#overlay rect").count()
    assert 0 < n < 252
    page.locator("#list button").first.click()
    assert page.locator("#overlay rect.active").count() == 1
    page.locator("#show").uncheck()
    assert page.locator("#overlay rect").count() == 0
    assert page.locator("#list button").count() == n
    page.locator("#show").check()
    page.locator("#score").select_option("0.50")
    assert page.locator("#overlay rect").count() <= n
    page.locator("#score").select_option("0.25")
    page.locator("#list button").first.click()
    page.screenshot(path=out / "tag-qa-inspector.png")
    page.locator("#frame").select_option("6")
    assert page.locator("#image").get_attribute("alt") == "Krea R183 original still"
    assert not errors, errors
    print("Inspector verified: 7 samples, working frame and label selectors, score filtering, box toggle, and proposal highlighting.")
