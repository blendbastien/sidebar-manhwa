/* Interface — 1.39 : ambiances de scène, transitions et titre à l'arrivée.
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
const save = mut => withLock(`set:${ID}.fxStore`, async () => { const s = norm(foundry.utils.deepClone(G('fxStore'))); mut(s); _s = s; await game.settings.set(ID, 'fxStore', s); });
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
  const bg = canvas?.primary?.background, tex = bg?.texture; if (q < 0) drop();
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
  const s0 = store(), rec = foundry.utils.deepClone(kind === 'world' ? s0.def : (kind === 'scene' ? s0.scenes : s0.folders)[doc.id] || {}); const up = kind === 'world' ? null : resolve(doc, kind, true); const inFolder = f => { let x = f; while (x) { if (x.id === doc.id) return true; x = x.folder; } return false; };
  const model = kind === 'scene' ? doc : (kind === 'folder' && (inFolder(canvas?.scene?.folder) ? canvas.scene : game.scenes.find(s => s.background?.src && inFolder(s.folder)))) || canvas?.scene || game.scenes.find(s => s.background?.src); const live = kind === 'scene' && canvas?.scene?.id === doc.id;
  const chip = (attr, val, name, sub, col, on) => `<button type="button" data-${attr}="${esc(val)}" class="${on ? 'on' : ''}" style="--a:${col.split(',')[0]};--b:${col.split(',')[1]}"><span>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`; const nameOf = m => m === undefined || m === 'aucune' ? 'aucun effet' : NAMES.get(m) || 'aucun effet';
  const draw = () => {
    const seg = (attr, L, v) => `<div class="sbfx-seg">${L.map(([k, n]) => `<button type="button" data-${attr}="${k}" class="${k === v ? 'on' : ''}">${n}</button>`).join('')}</div>`; const T = rec.title === undefined ? 'h' : rec.title ? 'o' : 'n';
    el.querySelector('.sbfx-side').innerHTML = `<div class="sbfx-f ${rec.mood === undefined || rec.mood === 'aucune' ? 'off' : ''}"><h4>Force</h4>${seg('power', [['soft', POWERS.soft], ['', POWERS['']], ['strong', POWERS.strong]], rec.power || '')}</div>
      <h4>Transition en arrivant</h4><div class="sbfx-tiles tr">${up ? chip('tr', '*', 'Par défaut', WIPES[up.tr][0], '#1b2033,#2b3252', rec.tr === undefined) : ''}${Object.entries(WIPES).map(([k, w]) => chip('tr', k, w[0], '', w[3], rec.tr === k)).join('')}</div>${kind === 'world' ? `<h4>Vitesse</h4>${seg('speed', Object.entries(SPEEDS).map(([k, v]) => [k, v[0]]), rec.speed)}` : ''}
      <h4>Titre à l'arrivée</h4>${seg('title', [...(up ? [['h', `Par défaut (${up.title ? 'oui' : 'non'})`]] : []), ['o', 'Oui'], ['n', 'Non']], T)}${kind === 'scene' ? `<input type="text" name="txt" value="${esc(rec.txt || '')}" placeholder="${esc(cleanName(doc))}" autocomplete="off">` : ''}`;
    el.querySelector('.sbfx-list').innerHTML = `<div class="sbfx-tiles">${up ? chip('mood', '*', 'Par défaut', nameOf(up.mood), '#1b2033,#2b3252', rec.mood === undefined) : ''}${chip('mood', 'aucune', 'Aucun effet', '', '#14161f,#262a3a', rec.mood === 'aucune')}</div>${MOODS.map(([g, L]) => `<h4>${g}</h4><div class="sbfx-tiles">${L.map(m => chip('mood', m[0], m[1], '', m[5], rec.mood === m[0])).join('')}</div>`).join('')}`;
  };
  let el, P = null, timer = null, Wv = null, gone = false; const eff = () => rec.mood === undefined ? up : rec; const push = () => { const m = moodOf(eff()); P?.d.set(m); Wv?.set(m?.fx || '', m ? m.look.fx / 100 * .8 : 0); if (P) P.vig.style.opacity = m ? m.look.vig / 100 * .85 : 0; if (live) { over = { id: doc.id, mood: eff().mood, power: eff().power }; apply(); } };
  const preview = async () => {
    const host = el.querySelector('.sbfx-view'); if (!model || !canvas?.app?.renderer) { host.classList.add('none'); return; } const src = model.background?.src || '', vid = /\.(webm|mp4|m4v|ogv)(\?|$)/i.test(src); let tex = null; try { tex = await foundry.canvas.loadTexture(vid ? model.thumb : src || model.thumb); } catch (e) { /* image introuvable */ } if (gone) return; if (!tex?.valid) { host.classList.add('none'); return; }
    const w = Math.min(460, 270 * tex.width / tex.height), h = w * tex.height / tex.width, r = canvas.app.renderer; const d = new Decor(r, tex, { x: 0, y: 0, width: w, height: h }, 2), rt = PIXI.RenderTexture.create({ width: Math.round(w), height: Math.round(h) }); const [a, b] = host.querySelectorAll('canvas'); a.width = b.width = Math.round(w); a.height = b.height = Math.round(h); host.style.width = `${Math.round(w)}px`; host.style.height = `${Math.round(h)}px`;
    P = { d, vig: host.querySelector('i') }; Wv = new Weather(b); const x = a.getContext('2d'); push(); d.look = { ...d.to }; d.i = [0, d.want]; let last = performance.now(); timer = setInterval(() => { if (!host.isConnected) return end(); const n = performance.now(), dt = Math.min(.12, (n - last) / 1000); last = n; try { d.tick(dt, n / 1000); r.render(d.mesh, { renderTexture: rt, clear: true }); x.clearRect(0, 0, a.width, a.height); x.drawImage(r.extract.canvas(rt), 0, 0); Wv.draw(dt, n / 1000); } catch (e) { console.warn(`${ID} | aperçu`, e); end(); } }, 50); P.end = () => { d.destroy(); rt.destroy(true); };
  };
  let demo = null, dc = null; const play = async key => { const w = WIPES[key]; const a = el.querySelector('.sbfx-view canvas'); if (!w?.[1] || !P || !a) return; const o = game.scenes.find(s => s.id !== model.id && s.thumb && s.id === canvas?.scene?.id) || game.scenes.find(s => s.id !== model.id && s.thumb); const c = document.createElement('canvas'); c.width = a.width; c.height = a.height; const x = c.getContext('2d'); x.fillStyle = '#1a2036'; x.fillRect(0, 0, c.width, c.height); if (o) try { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = foundry.utils.getRoute?.(o.thumb) ?? o.thumb; await i.decode(); const k = Math.max(c.width / i.width, c.height / i.height); x.drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) / 2, i.width * k, i.height * k); } catch (e) { /* sans vignette : fond uni */ } if (gone) return; try { if (!demo) { dc = document.createElement('canvas'); dc.className = 'dm'; el.querySelector('.sbfx-view').append(dc); demo = new Wipe(dc); } demo.start(c, w[1], rgbOf(P.d.info.tone)); demo.open((SPEEDS[kind === 'world' ? rec.speed : s0.def.speed] || SPEEDS.normale)[1], w[2] + .25); } catch (e) { console.warn(`${ID} | aperçu de transition`, e); } };
  const end = () => { if (gone) return; gone = true; clearInterval(timer); P?.end?.(); P = null; if (demo) { demo.live = false; demo.g.getExtension('WEBGL_lose_context')?.loseContext(); demo = null; } if (over) { over = null; } };
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title: kind === 'world' ? 'Ambiance et transitions · réglage général' : `Ambiance et transition · ${doc.name}`, icon: 'fa-solid fa-wand-magic-sparkles' }, classes: ['sbm-dialog', 'sbfx-dialog'], position: { width: 900 }, rejectClose: false,
    content: `<div class="sbm-panel sbfx-dlg"><div class="sbfx-l"><div class="sbfx-view"></div><div class="sbfx-side"></div></div><div class="sbfx-list"></div></div>`,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: () => 'save' }, { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (ev, dlg) => { el = (dlg instanceof HTMLElement ? dlg : dlg.element).querySelector('.sbfx-dlg'); el.querySelector('.sbfx-view').innerHTML = '<canvas></canvas><canvas></canvas><i></i>'; /* Foundry retire les toiles du contenu des fenêtres */ draw(); preview();
      el.addEventListener('input', e => { if (e.target.name === 'txt') { rec.txt = e.target.value.trim(); if (!rec.txt) delete rec.txt; } }); el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'txt') { e.preventDefault(); e.stopPropagation(); } });
      el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); const d = b.dataset; let p = null; if ('mood' in d) { if (d.mood === '*') { delete rec.mood; delete rec.power; } else rec.mood = d.mood; } else if ('power' in d) rec.power = d.power; else if ('tr' in d) { if (d.tr === '*') delete rec.tr; else rec.tr = d.tr; p = rec.tr ?? up?.tr; } else if ('speed' in d) { rec.speed = d.speed; p = rec.tr; } else if ('title' in d) { if (d.title === 'h') delete rec.title; else rec.title = d.title === 'o'; } else return; const y = el.querySelector('.sbfx-list').scrollTop; draw(); el.querySelector('.sbfx-list').scrollTop = y; push(); if (p) play(p); }); }
  }); end(); if (res === 'save') await save(s => { if (kind === 'world') s.def = rec; else { const o = kind === 'scene' ? s.scenes : s.folders; if (Object.keys(rec).length) o[doc.id] = rec; else delete o[doc.id]; } }); apply();
}

/* ── branchements ── */
Hooks.once('init', () => {
  const reg = (k, o) => game.settings.register(ID, k, o);
  reg('fxStore', { scope: 'world', config: false, type: Object, default: {}, onChange: () => { _s = null; apply(); } });
  reg('fxQuality', { name: 'Scènes : effets et transitions', hint: 'Pour cet écran seulement. Automatique : tout, puis moins si l\'image ralentit.', scope: 'client', config: true, type: String, choices: { auto: 'Automatique', full: 'Complets', mid: 'Moyens', light: 'Légers', off: 'Éteints' }, default: 'auto', onChange: () => { eased = 2; slow = 0; drop(); apply(true); } });
  game.settings.registerMenu(ID, 'fxConfig', { name: 'Scènes : ambiance et transitions', label: 'Réglage général…', hint: 'L\'ambiance, la transition, sa vitesse et le titre de toutes les scènes qui n\'ont pas leur propre choix.', icon: 'fa-solid fa-wand-magic-sparkles', restricted: true, type: class extends foundry.applications.api.ApplicationV2 { static DEFAULT_OPTIONS = { id: 'sbfx-menu-shim' }; async render() { await openFx(null, 'world'); return this; } async _renderHTML() { return ''; } _replaceHTML() {} } });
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
Hooks.on('getFolderContextOptions', (app, opts) => { if ((app?.documentName ?? app?.collection?.documentName) !== 'Scene') return; opts.push(entry(t => game.folders.get(t?.closest('[data-folder-id]')?.dataset.folderId), 'folder')); });
Hooks.on('renderSceneConfig', (app, html) => { try {
  if (!game.user.isGM) return; const root = elOf(html) ?? app.element, s = app.document; if (!root || !s?.id || root.querySelector('.sbfx-row')) return; const anchor = root.querySelector('.sbs-fillrow') || root.querySelector('[name="background.src"]')?.closest('.form-group'); if (!anchor) return;
  const say = () => { const r = resolve(s); return `${r.mood === 'aucune' ? 'Aucun effet' : NAMES.get(r.mood)} · ${WIPES[r.tr][0]}`; }; const row = document.createElement('div'); row.className = 'form-group sbs-fillrow sbfx-row'; row.innerHTML = '<label>Ambiance et transition</label><div class="form-fields"><button type="button" class="sbs-fillbtn"><i class="fa-solid fa-wand-magic-sparkles"></i> Régler…</button><span class="sbs-fillstate"></span></div>'; const st = row.querySelector('.sbs-fillstate'); st.textContent = say();
  row.querySelector('button').addEventListener('click', async ev => { ev.preventDefault(); await openFx(s); if (st.isConnected) st.textContent = say(); }); anchor.after(row);
} catch (e) { console.error(`${ID} | paramètres de scène`, e); } });
