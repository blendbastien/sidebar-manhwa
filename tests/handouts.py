"""Collage et sauvegarde avec la fiche Document réelle et deux pages Foundry simulées."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
sample = """<h2 style="font-family:Georgia; font-size:24pt; color:#2458ab">Regalia</h2>
<p onclick="void 0">Ordre de mission</p><ul><li><strong>Observer</strong></li><li>Rentrer</li></ul>
<script type="application/json">{}</script>"""


def paste(field, text, html=""):
    field.focus()
    field.evaluate("""(field, [text, html]) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        if (html) data.setData("text/html", html);
        field.dispatchEvent(new ClipboardEvent("paste", {
            clipboardData: data, bubbles: true, cancelable: true
        }));
    }""", [text, html])


def check_format(field):
    assert field.locator("h2").all_text_contents() == ["Regalia"], field.inner_html()
    assert field.locator("li").all_text_contents() == ["Observer", "Rentrer"]
    assert field.locator("script, [onclick]").count() == 0
    # Mesurer le texte réel, que les styles soient sur le bloc ou un descendant.
    style = field.evaluate("""field => {
        const textStyle = sel => {
            const node = document.createTreeWalker(field.querySelector(sel), NodeFilter.SHOW_TEXT).nextNode();
            return getComputedStyle(node.parentElement);
        };
        const title = textStyle("h2");
        return [title.fontFamily, title.fontSize, title.color, textStyle("li").fontWeight];
    }""")
    assert "Georgia" in style[0] and style[1:3] == ["32px", "rgb(36, 88, 171)"], style
    assert int(style[3]) >= 700, style


with sync_playwright() as pl:
    browser = pl.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page()
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda r: r.abort())
    page.route("http://localhost/", lambda r: r.fulfill(
        content_type="text/html", body='<!doctype html><main class="sbd-sheet"></main>'
    ))
    page.route("http://localhost/scripts/*.js", lambda r: r.fulfill(
        content_type="text/javascript", path=repo / "scripts" / Path(r.request.url).name
    ))
    page.goto("http://localhost/")
    page.add_style_tag(path=repo / "styles/journal.css")
    page.evaluate("""async () => {
        window.Hooks = {once(){}, on(){}};
        window.CONST = {DOCUMENT_OWNERSHIP_LEVELS: {NONE:0, OBSERVER:2, OWNER:3}};
        window.game = {users: [], user: {isGM:true}, settings: {
            get: (_, key) => key === 'docStyle' ? 'roll20' : undefined
        }};
        window.TextEditor = {enrichHTML: html => html};
        window.foundry = {utils: {randomID: () => 'freshId'}, applications: {api: {DocumentSheetV2: class {
            async render() {
                this._replaceHTML(await this._renderHTML(), this.element);
                this._onRender();
            }
        }}}};
        const {RollDocSheet} = await import('/scripts/doc-sheet.js');
        const contents = ['desc','gm'].map(id => ({
            id, type:'text', getFlag: () => id, text:{content:''}
        }));
        window.sheet = new RollDocSheet();
        sheet.element = document.querySelector('main');
        sheet.document = {isOwner:true, name:'Mission', getFlag(){}, pages:{contents}, update(){},
            updateEmbeddedDocuments(type, updates) {
                for (const u of updates) contents.find(p => p.id === u._id).text.content = u['text.content'];
            }
        };
        sheet.editing = true;
        await sheet.render();
    }""")
    desc = page.locator('[data-sbe="desc"] .sbe-flow')
    gm = page.locator('[data-sbe="gm"] .sbe-flow')
    paste(desc, "Regalia\nOrdre de mission\nObserver\nRentrer", sample)
    check_format(desc)
    desc.press("Control+a")
    desc.press("Control+c")
    gm.press("Control+v")
    check_format(gm)
    page.locator('[data-act="save"]').click()
    page.locator(".sbd-body").wait_for()
    check_format(page.locator(".sbd-body > .sbd-text:not(.gm)"))
    check_format(page.locator(".sbd-body > .gm"))
    page.evaluate("sheet.editing = true; sheet.render()")
    check_format(desc)
    check_format(gm)
    desc.press("Control+a")
    paste(desc, "Suite <b>brute</b> & fin")
    assert desc.inner_text().strip() == "Suite <b>brute</b> & fin"
    assert not desc.locator("b").count()
    check_format(gm)

    # Collage sans format sur un paragraphe ordinaire, puis annulation en une fois.
    desc.evaluate("f => f.innerHTML = '<p>Avant</p>'")
    gm.press("Control+a")
    gm.press("Control+c")
    desc.press("Control+a")
    desc.press("Control+Shift+v")
    assert "Ordre de mission" in desc.inner_text()
    assert not desc.locator("h2, strong, ul").count()
    desc.press("Control+z")
    assert desc.inner_text().strip() == "Avant"

    # Styles de traitement de texte, titres hérités et polices avec repli.
    desc.press("Control+a")
    paste(desc, "Récit", """
        <style>.MsoHeading1 {font: italic 18pt Cinzel, serif; color: red}
        .bleu {color: #2458ab}</style>
        <p class="bleu MsoHeading1">Récit</p>
        <div style="font-family:Georgia;color:#2458ab"><h3>Regalia</h3></div>
        <p><font size="7" face="Georgia" color="#2458ab">Épilogue</font></p>""")
    assert desc.locator("h1").evaluate("""h => {
        const s = getComputedStyle(h);
        return s.fontFamily.includes("Cinzel") && s.fontSize === '24px' &&
            s.color === "rgb(36, 88, 171)" && s.fontStyle === 'italic';
    }""")
    assert page.locator('#sbe-font-Cinzel').count() == 1
    assert desc.locator("h3").evaluate("""h => getComputedStyle(h).fontFamily.includes("Georgia")
        && getComputedStyle(h).color === "rgb(36, 88, 171)" """)
    assert desc.locator("p span").inner_text() == "Épilogue"
    assert desc.locator("style, font").count() == 0

    # Un contenu externe ne peut ni déclencher les actions de la fiche ni importer sa propre interface.
    desc.press("Control+a")
    paste(desc, "Texte", """<p data-act="delete" id="x" class="sbe-tb" contenteditable="false"
        style="position:fixed;background-image:url(https://example.org/photo);color:green">Texte</p>
        <a href="javascript:void(0)">Exemple</a><a href="https://example.org/">Site</a>
        <iframe></iframe><img src="absent" onerror="void 0">""")
    assert desc.locator("[id], [data-act], .sbe-tb, [contenteditable], iframe, img").count() == 0
    assert desc.locator("a").all_text_contents() == ["Site"]
    assert "Exemple" in desc.inner_text()
    assert "position:" not in desc.inner_html() and "url(" not in desc.inner_html()
    desc.press("Control+a")
    paste(desc, "Repli <b>brut</b>", "<script>void 0</script>")
    assert desc.inner_text().strip() == "Repli <b>brut</b>"

    # Le bloc copié reçoit un nouvel identifiant et reste masqué.
    for secret in ['<section class="secret revealed" id="old"><p>Indice</p></section>',
                   '<a class="sbd-secbtn" data-act="secret">Caché</a><p>Indice</p>']:
        desc.evaluate("f => f.replaceChildren()")
        paste(desc, "Indice", secret)
        assert desc.locator("section.secret:not(.revealed)#secret-freshId").inner_text() == "Indice"
        assert desc.locator("[data-act]").count() == 0
    check_format(gm)
    assert not errors, errors
    browser.close()
    print("Handouts OK · collage, copie entre éditeurs, sauvegarde, lecture et réouverture")
