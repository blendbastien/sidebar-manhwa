"""Navigation rapide du MJ avec le rendu du module et une interface Foundry simulée."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
# Le menu natif peut répartir les scènes sur plusieurs colonnes.
html = """<!doctype html><meta charset="utf-8"><style>
* { box-sizing: border-box }
body { margin: 0; overflow: hidden }
.flexcol { display: flex; flex-direction: column }
.flexcol > * { flex: none }
#scene-navigation { height: calc(100vh - 32px); width: 230px; gap: 8px; pointer-events: none }
#scene-navigation .scene-navigation-menu { flex-wrap: wrap; margin: 0; padding: 0; list-style: none }
#scene-navigation #scene-navigation-inactive { flex: 1; height: 0; padding-bottom: 68px; visibility: hidden }
#scene-navigation.expanded #scene-navigation-inactive { visibility: visible }
.ui-control { display: flex; height: 32px; pointer-events: auto }
.ellipsis { overflow: hidden; white-space: nowrap; text-overflow: ellipsis }
</style>
<nav id="scene-navigation" class="flexcol expanded">
  <menu id="scene-navigation-active" class="scene-navigation-menu flexcol">
    <li class="ui-control scene active" data-scene-id="active">Accueil</li>
  </menu>
  <menu id="scene-navigation-inactive" class="scene-navigation-menu flexcol"></menu>
</nav>"""


def check_end(page, expected):
    menu = page.locator("#scene-navigation-inactive")
    sizes = menu.evaluate("m => [m.clientWidth, m.scrollWidth, m.clientHeight, m.scrollHeight]")
    width, content_width, height, content_height = sizes
    assert content_width == width and content_height > height > 0, sizes
    # Faire défiler à la molette, sans l'auto-défilement des clics Playwright.
    menu.hover()
    page.mouse.wheel(0, content_height)
    page.wait_for_function("""() => {
        const m = document.getElementById('scene-navigation-inactive');
        return m.scrollTop + m.clientHeight >= m.scrollHeight - 1;
    }""")
    box = menu.locator("li:last-child").bounding_box()
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    assert page.evaluate("window.viewed") == expected


with sync_playwright() as pl:
    browser = pl.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.set_default_timeout(3000)
    page.set_content(html)
    page.add_style_tag(path=repo / "styles/scenes.css")
    page.evaluate("""() => {
        const hooks = {};
        window.Hooks = {once(){}, on(k, f){ hooks[k] = f; }};
        const collection = a => Object.assign(a, {get: id => a.find(s => s.id === id)});
        const folder = {name: "Regalia", id: "F", type: "Scene"};
        const maps = (n, folder) => Array.from({length: n}, (_, i) => ({
            id: (folder?.id ?? 'R') + i, sort: i, folder, name: "Carte " + i
        }));
        window.game = {user: {isGM: true}, settings: {get: () => true},
            folders: collection([folder]), scenes: collection([...maps(350), ...maps(1000, folder)])};
        const root = document.querySelector('nav');
        window.render = () => hooks.renderSceneNavigation({}, root);
        root.addEventListener('click', e => {
            const row = e.target.closest('[data-action="viewScene"]');
            if (row) window.viewed = row.dataset.sceneId;
        });
    }""")
    page.add_script_tag(path=repo / "scripts/scenenav.js")
    menu = page.locator("#scene-navigation-inactive")
    # La liste native doit rester intacte pour un joueur ou lorsque le MJ désactive les dossiers.
    menu.evaluate("m => m.innerHTML = '<li>Scène publique</li>'")
    page.evaluate("game.user.isGM = false; render()")
    assert menu.text_content() == "Scène publique"
    page.evaluate("game.user.isGM = true; game.settings.get = () => false; render()")
    assert menu.text_content() == "Scène publique"
    assert menu.evaluate("m => getComputedStyle(m).flexWrap") == "wrap"
    page.evaluate("game.settings.get = () => true; render()")
    assert menu.locator("li.scene").count() == 350
    check_end(page, "R349")
    menu.evaluate("m => m.scrollTop = 0")
    menu.locator('[data-sbm-folder="F"]').click()
    assert menu.locator("li.scene").count() == 1000
    page.set_viewport_size({"width": 1024, "height": 576})
    check_end(page, "F999")
    menu.evaluate("m => m.scrollTop = 0")
    menu.locator(".sbm-nav-back").click()
    assert menu.locator("li.scene").count() == 350
    page.locator("nav").evaluate("n => n.classList.remove('expanded')")
    assert menu.is_hidden()
    assert page.locator("#scene-navigation-active .active").is_visible()
    browser.close()
    print("Navigation rapide OK · 350 cartes à la racine, 1 000 dans un dossier, retour et repli")
