/* Interface — 1.41 : ambiances de scène, transitions et titre à l'arrivée.
 * Tout vit dans le réglage monde « fxStore » (aucune scène n'est modifiée) : { def, scenes: { id: rec }, folders: { id: rec } }
 *   rec = { mood, power, tr, title, txt } ; un champ absent se prend sur le dossier, puis le dossier parent, puis « def ».
 * L'image : fx/decor.js (dans la toile de Foundry) · la météo : fx/weather.js · le passage : fx/wipe.js · les listes : fx/moods.js */
import { withLock } from './lock.js';
import { MOODS, POWERS, WIPES, SPEEDS, moodOf } from './fx/moods.js';
import { Decor } from './fx/decor.js';
import { Weather } from './fx/weather.js';
import { Wipe } from './fx/wipe.js';
const ID = 'sidebar-manhwa'; const G = k => game.settings.get(ID, k); const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const elOf = t => (t instanceof HTMLElement ? t : t?.[0] ?? t); const wait = ms => new Promise(r => setTimeout(r, ms)); const frame = () => new Promise(r => requestAnimationFrame(r));
const NAMES = new Map(MOODS.flatMap(([, L]) => L.map(m => [m[0], m[1]])));

/* ── données ── */
const had = (k, d) => { try { return G(k) ?? d; } catch (e) { return d; } };   /* réglages de l'ancien fondu (jusqu'à la 1.38) */
const base = () => { const ms = Number(had('fadeMs', 1)) || 1; return { mood: 'aucune', power: '', tr: had('fadeOn', true) ? 'fondu' : 'aucune', speed: ms <= .6 ? 'rapide' : ms >= 1.6 ? 'lente' : 'normale', title: !!had('fadeName', false) }; };
const norm = v => ({ def: { ...base(), ...(v?.def || {}) }, scenes: { ...(v?.scenes || {}) }, folders: { ...(v?.folders || {}) } });
let _s = null; const store = () => (_s ??= norm(G('fxStore')));
const save = mut => withLock(`set:${ID}.fxStore`, async () => { const s = norm(foundry.utils.deepClone(G('fxStore'))); mut(s); await game.settings.set(ID, 'fxStore', s); _s = null; });
/** du plus proche au plus général : la scène, ses dossiers, le monde */
function chain(doc, kind, skip = false) { const s = store(), out = []; if (kind === 'scene') { if (!skip) out.push([s.scenes[doc.id], doc.name]); skip = false; } let f = kind === 'world' ? null : kind === 'scene' ? doc.folder : doc; while (f) { if (!skip) out.push([s.folders[f.id], f.name]); skip = false; f = f.folder; } out.push([s.def, 'réglage général']); return out.filter(([r]) => r); }
function resolve(doc, kind = 'scene', skip = false) { const C = chain(doc, kind, skip), pick = k => C.find(([r]) => r[k] !== undefined) || [{}, '']; const [m, mf] = pick('mood'), [t, tf] = pick('tr'), [a, af] = pick('title'); return { mood: m.mood, power: m.power || '', tr: WIPES[t.tr] ? t.tr : 'fondu', title: !!a.title, from: { mood: mf, tr: tf, title: af } }; }
const cleanName = s => String(s.navName || s.name || '').replace(/^\s*(\([^)]{1,4}\)|\[[^\]]{1,4}\])\s*/, '').trim(); const titleOf = s => store().scenes[s.id]?.txt || cleanName(s);

/* ── qualité, propre à chaque écran : 2 complète, 1 moyenne, 0 légère, -1 éteinte ── */
let eased = 2, slow = 0; const level = () => { const q = G('fxQuality'); return q === 'auto' ? eased : { full: 2, mid: 1, light: 0, off: -1 }[q] ?? 2; };
function watch(ms) { if (G('fxQuality') !== 'auto' || document.hidden || !document.hasFocus() || Q.live) { slow = 0; return; } slow = ms > 36 ? slow + ms : Math.max(0, slow - ms * 2); if (slow > 7000 && eased > 0) { slow = 0; eased--; if (D) { D.destroy(); D = null; } apply(true); } }

/* ── l'ambiance de la scène affichée ── */
let D = null, W = null, box = null, vig = null, over = null, cur = null, ticking = false, flash = 0, bolt = 5; const Q = { live: false };
function layer() { if (box?.isConnected) return; const b = document.getElementById('board'); if (!b) return; box = document.createElement('div'); box.id = 'sbfx'; box.innerHTML = '<canvas></canvas><i></i>'; b.after(box); vig = box.lastElementChild; W = new Weather(box.firstElementChild); }
function drop() { if (D) { D.destroy(); D = null; } }
const effective = s => over && over.id === s.id ? over : resolve(s);
function apply(now = false) {
  const s = globalThis.canvas?.ready ? canvas.scene : null, q = level(); layer(); const m = s && q >= 0 ? moodOf(effective(s)) : null; const before = JSON.stringify(cur && [cur.light, cur.look.light]); cur = m;
  const bg = globalThis.canvas?.primary?.background, tex = bg?.texture; if (q < 0) drop();
  if (m && !D && tex?.valid && tex.width > 1) try { const R = canvas.dimensions.sceneRect; D = new Decor(canvas.app.renderer, tex, R, q); D.mesh.elevation = bg.elevation || 0; canvas.primary.addChild(D.mesh); canvas.primary.sortDirty = true; } catch (e) { console.error(`${ID} | ambiance`, e); D = null; }
  D?.set(m, now); if (W) { W.set(m?.fx || '', m ? m.look.fx / 100 * [.35, .7, 1.1][q] : 0); vig.style.opacity = m ? (m.look.vig / 100 * .85).toFixed(2) : 0; }
  if ((D || W?.on) && !ticking) { ticking = true; canvas.app.ticker.add(tick, null, PIXI.UPDATE_PRIORITY.HIGH); } if (JSON.stringify(m && [m.light, m.look.light]) !== before) Hooks.callAll('sbfxMood');
}
function stop() { if (ticking) { ticking = false; canvas?.app?.ticker?.remove(tick, null); } }
function tick() {
  if (!canvas?.ready) return; const ms = canvas.app.ticker.elapsedMS, dt = Math.min(.1, ms / 1000), t = performance.now() / 1000; watch(ms);
  if (cur?.fx === 'storm') { bolt -= dt; if (bolt < 0) { bolt = 6 + Math.random() * 13; flash = 1; } } flash = flash > .01 ? Math.min(1, flash * Math.exp(-dt * 5) * (Math.random() < .08 ? 1.7 : 1)) : 0;
  if (D) { D.tick(dt, t, flash); if (!cur && D.idle) drop(); }
  if (W?.on) { const w = innerWidth, h = innerHeight; W.size(w, h); W.draw(dt, t); } if (!D && !W?.on) stop();
}
/* le remplissage autour de la carte suit l'heure du jour (scenes.js) */
const HOUR = { dawn: [1, .95, .9], gold: [1.05, .97, .8], dusk: [.92, .7, .74], night: [.3, .4, .62], fire: [1, .68, .46], cold: [.85, .95, 1.08], blood: [.85, .3, .32], eerie: [.62, .9, .7], dream: [1.02, .98, 1.05], noir: [.9, .9, .9] };
export function hourTint() { const h = cur && HOUR[cur.light]; if (!h) return [1, 1, 1]; const k = (cur.look.light ?? 100) / 100; return h.map(x => 1 + (x - 1) * k); }

/* ── le passage d'une scène à l'autre ── */
let wipe = null, wc = null, guard = null, shown = null;
const rgbOf = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#d9b873'; x.fillStyle = c || ''; const m = /^#(..)(..)(..)$/.exec(x.fillStyle); return m ? m.slice(1).map(h => parseInt(h, 16) / 255) : [.85, .72, .45]; };
function photo() {
  const v = canvas.app.view, k = Math.min(1, 1920 / v.width), c = document.createElement('canvas'); c.width = Math.round(v.width * k); c.height = Math.round(v.height * k); const x = c.getContext('2d'); canvas.app.render(); x.drawImage(v, 0, 0, c.width, c.height);
  if (W?.on) x.drawImage(W.c, 0, 0, c.width, c.height); const o = Number(vig?.style.opacity) || 0; if (o) { const g = x.createRadialGradient(.5, .5, .32, .5, .5, .78); g.addColorStop(0, 'rgba(4,6,12,0)'); g.addColorStop(1, `rgba(4,6,12,${o})`); x.save(); x.scale(c.width, c.height); x.fillStyle = g; x.fillRect(0, 0, 1, 1); x.restore(); }
  if (Q.live) { wipe.draw((performance.now() - wipe.t0) / 1000); x.drawImage(wc, 0, 0, c.width, c.height); } return c;
}
function leave(next) {
  if (!canvas?.ready || !canvas.scene || !next?.id || next.id === canvas.scene.id || document.hidden || level() < 0) return; let k = resolve(next).tr; if (WIPES[k][1] && matchMedia('(prefers-reduced-motion: reduce)').matches) k = 'fondu'; if (!WIPES[k][1]) return;
  if (!wc) { layer(); wc = document.createElement('canvas'); wc.id = 'sbfx-wipe'; box.after(wc); wipe = new Wipe(wc); } const src = photo(); if (!wipe.start(src, WIPES[k][1], rgbOf(D?.info.tone))) return;
  Q.live = true; Q.key = k; wc.classList.add('on'); document.body.classList.add('sbfx-tr'); clearTimeout(guard); guard = setTimeout(arrive, 45000);
}
async function arrive() { clearTimeout(guard); if (!Q.live || wipe.opening) return; await frame(); await frame(); const sp = SPEEDS[store().def.speed] || SPEEDS.normale; await wipe.open(sp[1], WIPES[Q.key][2]); if (wipe.live) return; Q.live = false; wc.classList.remove('on'); document.body.classList.remove('sbfx-tr'); }

/* ── le titre à l'arrivée ── */
async function title(s, text = titleOf(s), tone = D?.info.tone) { document.getElementById('sbfx-title')?.remove(); if (!text) return; const t = document.createElement('div'); t.id = 'sbfx-title'; t.style.setProperty('--tone', tone || '#e8cf9a'); t.innerHTML = `<b>${esc(text)}</b>`; document.body.append(t); await wait(5400); t.remove(); }

/* ── la fenêtre : la même pour une scène, un dossier ou le monde ── */
export async function openFx(doc, kind = 'scene') {
  if (!game.user.isGM) return;
  const s0 = store(), rec = foundry.utils.deepClone(kind === 'world' ? s0.def : (kind === 'scene' ? s0.scenes : s0.folders)[doc.id] || {}); const up = kind === 'world' ? null : resolve(doc, kind, true); const inFolder = f => { let x = f; while (x) { if (x.id === doc.id) return true; x = x.folder; } return false; };
  const model = kind === 'scene' ? doc : (kind === 'folder' && (inFolder(canvas?.scene?.folder) ? canvas.scene : game.scenes.find(s => s.background?.src && inFolder(s.folder)))) || canvas?.scene || game.scenes.find(s => s.background?.src); const live = kind === 'scene' && canvas?.scene?.id === doc.id;
  // Un seul formulaire et un seul aperçu par fenêtre. Changer de choix ne recrée pas les boutons.
  const isScene = kind === 'scene', general = kind === 'world';
  const scope = general ? 'Monde' : isScene ? 'Scène' : 'Dossier';
  const nameOf = key => NAMES.get(key) || 'Aucun effet';
  const picked = key => rec[key] ?? up?.[key];
  const trKey = () => WIPES[picked('tr')] ? picked('tr') : 'fondu';
  const speed = () => SPEEDS[general ? rec.speed : s0.def.speed] || SPEEDS.normale;
  const label = () => picked('title') ? (isScene && rec.txt || (model ? cleanName(model) : 'Nom de la scène')) : '';
  const menu = [
    ['mood', 'fa-cloud-sun', 'Ambiance'],
    ['tr', 'fa-film', 'Transition'],
    ['title', 'fa-heading', 'Nom affiché']
  ];
  const btn = (key, value, text, colors) => {
    const [a, b] = colors?.split(',') ?? [];
    const dot = a ? `<span aria-hidden="true" style="--a:${a};--b:${b}"></span>` : '';
    return `<button type="button" data-${key}="${esc(value)}">${dot}${esc(text)}</button>`;
  };
  const inherit = (key, text) => up ? `<button type="button" class="sbfx-inherit" data-${key}="*">
    <i class="fa-solid fa-arrow-turn-up"></i>Hériter · ${esc(up.from[key])} · ${esc(text)}</button>` : '';
  const grid = (key, list) => `<div class="sbfx-tiles">${list.map(([k, text, colors]) => btn(key, k, text, colors)).join('')}</div>`;
  const content = `<div class="sbm-panel sbfx-dlg">
    <div class="sbfx-l">
      <div class="sbfx-scope"><strong>${scope}</strong> ${esc(doc?.name ?? 'Réglages par défaut')}</div>
      <div class="sbfx-view"></div>
      <div class="sbfx-menu" role="group" aria-label="Réglages de scène">${menu.map(([k, icon, text]) =>
        `<button type="button" data-page="${k}"><i class="fa-solid ${icon}"></i>${text}<span></span><i class="fa-solid fa-angle-right"></i></button>`).join('')}</div>
      <button type="button" class="sbfx-replay" disabled><i class="fa-solid fa-play"></i> Rejouer l’arrivée</button>
      <p>${general ? 'Chaque dossier ou scène peut remplacer ces choix.' : isScene ? 'Les choix hérités suivent le dossier, puis le monde.' : 'Ces choix se transmettent aux sous-dossiers et aux scènes sans réglage propre.'}</p>
    </div>
    <div class="sbfx-list">
      <section data-pane="mood">
        <h3>Ambiance</h3><p>Lumière et météo pendant la scène.</p>
        ${inherit('mood', nameOf(up?.mood))}
        <div class="sbfx-power"><h4>Intensité</h4>${grid('power', Object.entries(POWERS))}</div>
        <div class="sbfx-plain">${btn('mood', 'aucune', 'Aucun effet')}</div>
        ${MOODS.map(([g, list]) => `<h4>${esc(g)}</h4>${grid('mood', list.map(m => [m[0], m[1], m[5]]))}`).join('')}
      </section>
      <section data-pane="tr" hidden>
        <h3>Transition</h3><p>Effet joué à l’entrée dans la scène.</p>
        ${inherit('tr', WIPES[up?.tr]?.[0])}
        ${grid('tr', Object.entries(WIPES).map(([k, v]) => [k, v[0], v[3]]))}
        <h4>Vitesse du monde</h4>
        ${general ? grid('speed', Object.entries(SPEEDS).map(([k, v]) => [k, v[0]])) : `<p>${speed()[0]} · Modifiable dans les réglages généraux.</p>`}
        <p class="sbfx-info">${had('fadeGm', true) ? 'Le MJ voit aussi les transitions.' : 'Les transitions sont désactivées pour le MJ dans les paramètres du module.'} Le nom peut apparaître même sans transition.</p>
      </section>
      <section data-pane="title" hidden>
        <h3>Nom affiché</h3><p>Afficher le nom de la scène à l’arrivée sur les écrans du MJ et des joueurs.</p>
        ${inherit('title', up?.title ? 'Affiché' : 'Masqué')}
        ${grid('title', [['o', 'Afficher'], ['n', 'Masquer']])}
        ${isScene ? `<label class="sbfx-name">Titre personnalisé
          <input type="text" name="txt" value="${esc(rec.txt || '')}" placeholder="${esc(cleanName(doc))}" autocomplete="off"></label>
          <p>Laisse ce champ vide pour utiliser le nom de navigation ou, à défaut, le nom de la scène.</p>` :
          '<p>Chaque scène peut avoir un titre personnalisé. Sinon son nom de navigation est utilisé, puis son nom réel.</p>'}
        <div class="sbfx-info"><b>À l’écran</b><div class="sbfx-title-sample"></div></div>
      </section>
    </div>
    ${G('fxQuality') === 'off' ? '<p class="sbfx-alert">Les effets sont éteints sur cet écran. Tu peux les réactiver dans les paramètres du module.</p>' : ''}
  </div>`;
  let page = 'mood';
  const update = () => {
    const values = { mood: nameOf(picked('mood')), tr: WIPES[trKey()][0], title: picked('title') ? 'Affiché' : 'Masqué' };
    for (const [k] of menu) {
      const nav = el.querySelector(`[data-page="${k}"]`);
      nav.setAttribute('aria-pressed', String(page === k));
      nav.querySelector('span').textContent = values[k];
      el.querySelector(`[data-pane="${k}"]`).hidden = page !== k;
    }
    const choices = { mood: rec.mood ?? '*', power: rec.power || '', tr: rec.tr ?? '*', speed: rec.speed, title: rec.title === undefined ? '*' : rec.title ? 'o' : 'n' };
    for (const [key, val] of Object.entries(choices)) {
      for (const b of el.querySelectorAll(`button[data-${key}]`)) {
        const on = b.dataset[key] === val;
        if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
      }
    }
    el.querySelector('.sbfx-power').hidden = !moodOf(rec);
    el.querySelector('.sbfx-replay').disabled = !P || (trKey() === 'aucune' && !picked('title'));
    const input = el.querySelector('[name="txt"]');
    if (input) input.disabled = !picked('title');
    updateTitle();
  };
  const updateTitle = () => {
    el.querySelector('.sbfx-title-sample').textContent = label() || 'Aucun nom affiché';
    const b = el.querySelector('.sbfx-view b');
    b.textContent = label();
    b.hidden = page !== 'title' || !label();
  };
  let el, P = null, timer = null, Wv = null, gone = false; const eff = () => rec.mood === undefined ? up : rec; const push = () => { const m = moodOf(eff()); P?.d.set(m); Wv?.set(m?.fx || '', m ? m.look.fx / 100 * .8 : 0); if (P) P.vig.style.opacity = m ? m.look.vig / 100 * .85 : 0; if (live) { over = { id: doc.id, mood: eff().mood, power: eff().power }; apply(); } };
  const preview = async () => {
    const host = el.querySelector('.sbfx-view'); if (!model || !canvas?.app?.renderer) { host.classList.add('none'); return; } const src = model.background?.src || '', vid = /\.(webm|mp4|m4v|ogv)(\?|$)/i.test(src); let tex = null; try { tex = await foundry.canvas.loadTexture(vid ? model.thumb : src || model.thumb); } catch (e) { /* image introuvable */ } if (gone) return; if (!tex?.valid) { host.classList.add('none'); return; }
    const w = Math.min(460, 270 * tex.width / tex.height), h = w * tex.height / tex.width, r = canvas.app.renderer; const d = new Decor(r, tex, { x: 0, y: 0, width: w, height: h }, 2), rt = PIXI.RenderTexture.create({ width: Math.round(w), height: Math.round(h) }); const [a, b] = host.querySelectorAll('canvas'); a.width = b.width = Math.round(w); a.height = b.height = Math.round(h); host.style.width = `${Math.round(w)}px`; host.style.aspectRatio = `${a.width} / ${a.height}`;
    P = { d, vig: host.querySelector('i') }; Wv = new Weather(b); const x = a.getContext('2d'); update(); push(); d.look = { ...d.to }; d.i = [0, d.want]; let last = performance.now(); timer = setInterval(() => { if (!host.isConnected) return end(); if (document.hidden) return; const n = performance.now(), dt = Math.min(.12, (n - last) / 1000); last = n; try { d.tick(dt, n / 1000); r.render(d.mesh, { renderTexture: rt, clear: true }); x.clearRect(0, 0, a.width, a.height); x.drawImage(r.extract.canvas(rt), 0, 0); Wv.draw(dt, n / 1000); } catch (e) { console.warn(`${ID} | aperçu`, e); end(); } }, 67); P.end = () => { d.destroy(); rt.destroy(true); };
  };
  let demo = null, dc = null; const play = async (key, turn) => { const w = WIPES[key]; const a = el.querySelector('.sbfx-view canvas'); if (!w?.[1] || !P || !a) return; const o = game.scenes.find(s => s.id !== model.id && s.thumb && s.id === canvas?.scene?.id) || game.scenes.find(s => s.id !== model.id && s.thumb); const c = document.createElement('canvas'); c.width = a.width; c.height = a.height; const x = c.getContext('2d'); x.fillStyle = '#1a2036'; x.fillRect(0, 0, c.width, c.height); if (o) try { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = foundry.utils.getRoute?.(o.thumb) ?? o.thumb; await i.decode(); const k = Math.max(c.width / i.width, c.height / i.height); x.drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); } catch (e) { /* sans vignette : fond uni */ } if (gone || turn !== turnPreview || !P) return; try { if (!demo) { dc = document.createElement('canvas'); dc.className = 'dm'; el.querySelector('.sbfx-view').append(dc); demo = new Wipe(dc); } if (demo.start(c, w[1], rgbOf(P.d.info.tone))) demo.open(speed()[1], w[2] + .25); } catch (e) { console.warn(`${ID} | aperçu de transition`, e); } };
  let turnPreview = 0, titleTimer;
  function replay() {
    const turn = ++turnPreview;
    clearTimeout(titleTimer);
    const b = el.querySelector('.sbfx-view b');
    b.hidden = true;
    demo?.stop();
    play(trKey(), turn);
    if (!label()) return;
    titleTimer = setTimeout(() => {
      if (gone || turn !== turnPreview) return;
      b.textContent = label(); b.hidden = !label();
      titleTimer = setTimeout(() => { if (!gone && page !== 'title') b.hidden = true; }, 5400);
    }, trKey() === 'aucune' ? 200 : 900);
  }
  const end = () => {
    if (gone) return;
    gone = true;
    clearTimeout(titleTimer);
    clearInterval(timer);
    P?.end?.(); P = null;
    if (demo) {
      demo.stop();
      demo.g.getExtension('WEBGL_lose_context')?.loseContext();
      demo = null;
    }
    if (live && over?.id === doc.id) over = null;
  };
  const bind = (ev, dlg) => {
    el = (dlg instanceof HTMLElement ? dlg : dlg.element).querySelector('.sbfx-dlg');
    el.querySelector('.sbfx-view').innerHTML = '<canvas></canvas><canvas></canvas><i></i><b hidden></b><small>Aperçu indisponible</small>';
    update();
    preview().catch(err => {
      console.warn(`${ID} | aperçu`, err);
      el.querySelector('.sbfx-view').classList.add('none');
    });
    el.addEventListener('input', e => {
      if (e.target.name !== 'txt') return;
      rec.txt = e.target.value.trim();
      if (!rec.txt) delete rec.txt;
      updateTitle();
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.name === 'txt') { e.preventDefault(); e.stopPropagation(); }
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (b.matches('.sbfx-replay')) return replay();
      const d = b.dataset;
      if (d.page) {
        if (d.page === page) return;
        page = d.page;
        el.querySelector('.sbfx-list').scrollTop = 0;
      } else if ('mood' in d) {
        if (d.mood === '*') { delete rec.mood; delete rec.power; }
        else rec.mood = d.mood;
      } else if ('power' in d) rec.power = d.power;
      else if ('tr' in d) {
        if (d.tr === '*') delete rec.tr;
        else rec.tr = d.tr;
      } else if ('speed' in d) rec.speed = d.speed;
      else if ('title' in d) {
        if (d.title === '*') delete rec.title;
        else rec.title = d.title === 'o';
      } else return;
      update();
      if ('mood' in d || 'power' in d) push();
      if ('tr' in d || 'speed' in d) replay();
    });
  };
  let res;
  try {
    res = await foundry.applications.api.DialogV2.wait({
      window: { title: 'Ambiance et transition', icon: 'fa-solid fa-wand-magic-sparkles' },
      classes: ['sbm-dialog', 'sbfx-dialog'], position: { width: 864 }, rejectClose: false, content,
      buttons: [
        { action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: () => 'save' },
        { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }
      ], render: bind
    });
    end();
    if (res === 'save') await save(s => {
      if (general) s.def = rec;
      else {
        const records = isScene ? s.scenes : s.folders;
        if (Object.keys(rec).length) records[doc.id] = rec;
        else delete records[doc.id];
      }
    });
  } finally { end(); if (live || res === 'save') apply(); }
}

/* ── branchements ── */
Hooks.once('init', () => {
  const reg = (k, o) => game.settings.register(ID, k, o);
  reg('fxStore', { scope: 'world', config: false, type: Object, default: {}, onChange: () => { _s = null; apply(); } });
  reg('fxQuality', { name: 'Scènes · Qualité des effets sur cet écran', hint: 'Le mode automatique réduit les effets en cas de ralentissement. Le mode éteint masque aussi les transitions et les titres sur cet écran.', scope: 'client', config: true, type: String, choices: { auto: 'Automatique', full: 'Complets', mid: 'Moyens', light: 'Légers', off: 'Éteints' }, default: 'auto', onChange: () => { eased = 2; slow = 0; drop(); apply(true); } });
  game.settings.registerMenu(ID, 'fxConfig', { name: 'Scènes · Ambiance et transition', label: 'Réglages du monde…', hint: 'Définis la lumière, le fondu, la vitesse et le nom affiché. Un clic droit sur une scène ou un dossier permet de les personnaliser.', icon: 'fa-solid fa-wand-magic-sparkles', restricted: true, type: class extends foundry.applications.api.ApplicationV2 { static DEFAULT_OPTIONS = { id: 'sbfx-menu-shim' }; async render() { await openFx(null, 'world'); return this; } async _renderHTML() { return ''; } _replaceHTML() {} } });
});
/* on charge d'abord la nouvelle scène, l'ancienne restant vivante ; la photo est prise juste avant le changement */
let turn = 0;
Hooks.once('setup', () => { const S = foundry.documents.Scene, view = S.prototype.view; S.prototype.view = async function (...a) {
  if (!canvas?.ready || game.scenes.viewed?.id === this.id || level() < 0 || (game.user.isGM && !had('fadeGm', true)) || resolve(this).tr === 'aucune') return view.apply(this, a);
  const me = ++turn; try { await game.scenes.preload?.(this.id); } catch (e) { /* Foundry la chargera lui-même */ } if (me !== turn) return this;
  try { leave(this); } catch (e) { console.error(`${ID} | transition`, e); } try { return await view.apply(this, a); } catch (e) { arrive(); throw e; } }; });
Hooks.on('canvasTearDown', () => { stop(); drop(); cur = null; });
Hooks.on('canvasReady', () => { const s = canvas.scene; drop(); cur = null; apply(true); arrive(); const first = shown === null, again = shown === s?.id; shown = s?.id ?? ''; if (s && !first && !again && level() >= 0 && resolve(s).title) setTimeout(() => { if (canvas.scene?.id === s.id) title(s); }, Q.live ? 900 : 200); });
Hooks.on('updateScene', (s, ch) => { if (s.id === globalThis.canvas?.scene?.id && 'folder' in ch) apply(); });
const entry = (get, kind) => ({ name: 'Ambiance et transition…', icon: '<i class="fa-solid fa-wand-magic-sparkles"></i>', condition: () => game.user.isGM, callback: t => { const d = get(elOf(t)); if (d) openFx(d, kind); } });
Hooks.on('getSceneContextOptions', (app, opts) => { if (!opts.some(o => o.name === 'Ambiance et transition…')) opts.push(entry(t => game.scenes.get(t?.closest('[data-entry-id]')?.dataset.entryId ?? t?.closest('[data-scene-id]')?.dataset.sceneId), 'scene')); });
Hooks.on('getFolderContextOptions', (app, opts) => { if ((app?.documentName ?? app?.constructor?.documentName ?? app?.collection?.documentName) !== 'Scene' || opts.some(o => o.name === 'Ambiance et transition…')) return; opts.push(entry(t => game.folders.get(t?.closest('[data-folder-id]')?.dataset.folderId), 'folder')); });
Hooks.on('renderSceneConfig', (app, html) => { try {
  if (!game.user.isGM) return; const root = elOf(html) ?? app.element, s = app.document; if (!root || !s?.id || root.querySelector('.sbfx-row')) return; const anchor = root.querySelector('.sbs-fillrow') || root.querySelector('[name="background.src"]')?.closest('.form-group'); if (!anchor) return;
  const say = () => { const r = resolve(s); return `${r.mood === 'aucune' ? 'Aucun effet' : NAMES.get(r.mood)} · ${WIPES[r.tr][0]} · Nom ${r.title ? 'affiché' : 'masqué'}`; }; const row = document.createElement('div'); row.className = 'form-group sbs-fillrow sbfx-row'; row.innerHTML = '<label>Ambiance et transition</label><div class="form-fields"><button type="button" class="sbs-fillbtn"><i class="fa-solid fa-wand-magic-sparkles"></i> Régler…</button><span class="sbs-fillstate"></span></div>'; const st = row.querySelector('.sbs-fillstate'); st.textContent = say();
  row.querySelector('button').addEventListener('click', async ev => { ev.preventDefault(); await openFx(s); if (st.isConnected) st.textContent = say(); }); anchor.after(row);
} catch (e) { console.error(`${ID} | paramètres de scène`, e); } });
