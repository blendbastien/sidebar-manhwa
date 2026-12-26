/* Sidebar Manhwa — volet Playlists.
 * Foundry v13 impose une icône sur les <i> directs des dossiers. Les icônes ajoutées utilisent des <span>.
 * Le fondu est celui de Foundry. Seule l'action explicite du MJ écrit dans les PlaylistSound. */
import { lzAttr, lzSet, lazyScan } from './lazy.js';
import { withLock } from './lock.js';
import './prefs.js';
import './keepplace.js';
import './order.js';
import { initDefaults, openDefaults, hasOwn, isLocked, isPLocked, DEFAULTS_API } from './defaults.js';
const ID = 'sidebar-manhwa';
const STORE_V = 1;
const GROUPS = ['Mood', 'Univers', 'Style', 'Autre'];
const SEED_TAGS = {
  'Fantasy': { group: 'Mood', color: '#7bd88f' }, 'Calme': { group: 'Mood', color: '#8ecae6' },
  'Dark': { group: 'Mood', color: '#9d4edd' }, 'Sad': { group: 'Mood', color: '#5c7cfa' },
  'Épique': { group: 'Mood', color: '#ffb703' }, 'Futuriste': { group: 'Mood', color: '#00d4ff' },
  'Tension': { group: 'Mood', color: '#ef476f' }, 'Hopeful': { group: 'Mood', color: '#ffd166' },
  'Chill': { group: 'Mood', color: '#90e0ef' }, 'Mystère': { group: 'Mood', color: '#b8c0ff' },
  'Système': { group: 'Univers', color: '#4cc9f0' }, 'Eos': { group: 'Univers', color: '#e9c46a' },
  'Andromeda': { group: 'Univers', color: '#219ebc' }, 'Clockwork': { group: 'Univers', color: '#e67e22' },
  'Cordelia': { group: 'Univers', color: '#58b94b' }, 'Eryndor': { group: 'Univers', color: '#d62839' },
  'Hyperion': { group: 'Univers', color: '#a2d2ff' }, 'Inertia': { group: 'Univers', color: '#c77dff' },
  'Nova Stella': { group: 'Univers', color: '#f72585' }, 'Triangulum': { group: 'Univers', color: '#8338ec' }
};
/* Icône proposée d'après le nom (s'adapte à l'arborescence existante). Ordre = priorité. */
const ICONS = [
  [/combat|battle|bataille/, 'fa-swords'], [/epique|epic/, 'fa-crown'],
  [/voiture|car\b/, 'fa-car-side'], [/aeronef|avion/, 'fa-plane'], [/helico/, 'fa-helicopter'],
  [/train/, 'fa-train'], [/\bbus\b/, 'fa-bus'], [/moto/, 'fa-motorcycle'], [/sirene/, 'fa-truck-medical'],
  [/vehicule/, 'fa-car-side'], [/door|porte/, 'fa-door-open'], [/explosion/, 'fa-explosion'],
  [/earthquake|seisme/, 'fa-house-crack'], [/alarme/, 'fa-bell'], [/arme|gun/, 'fa-gun'],
  [/footstep/, 'fa-shoe-prints'], [/\bfeu\b|fire/, 'fa-fire'], [/magie|magic/, 'fa-wand-sparkles'],
  [/monstre/, 'fa-dragon'], [/telephone|phone/, 'fa-phone'], [/verre|glass/, 'fa-wine-glass'],
  [/hopital|hospital/, 'fa-hospital'], [/elevator|ascenseur/, 'fa-elevator'], [/cuisine/, 'fa-utensils'],
  [/\bpc\b|ordinateur/, 'fa-computer'], [/cinemat/, 'fa-film'], [/meteo|pluie|rain/, 'fa-cloud-rain'],
  [/ville|city/, 'fa-city'], [/foule|crowd|arena/, 'fa-people-group'], [/firework/, 'fa-burst'],
  [/futur|science|sci-fi|stellar|interstellar/, 'fa-user-astronaut'], [/fantasy/, 'fa-hat-wizard'],
  [/calme|chill/, 'fa-leaf'], [/dark|horreur|horror/, 'fa-skull'], [/sad|emotion|triste/, 'fa-heart-crack'],
  [/hopeful|espoir/, 'fa-sun'], [/tension|suspense/, 'fa-bolt'], [/course|poursuite|chase/, 'fa-person-running'],
  [/school|ecole/, 'fa-school'], [/menu/, 'fa-bars'], [/radio/, 'fa-radio'],
  [/classique|noblesse/, 'fa-chess-queen'], [/phonk|breakcore/, 'fa-headphones'], [/apocalyp/, 'fa-radiation'],
  [/asiat/, 'fa-torii-gate'], [/steampunk/, 'fa-gear'], [/desert/, 'fa-sun-plant-wilt'],
  [/cordelia|light fantasy/, 'fa-feather'], [/secret/, 'fa-user-secret'], [/post-modern|moderne|modern/, 'fa-building'],
  [/licence|ost/, 'fa-compact-disc'], [/atmosph/, 'fa-cloud-moon'], [/ambient|ambiance/, 'fa-wave-square'],
  [/sfx/, 'fa-burst'], [/univers|monde/, 'fa-earth-europe'], [/divers/, 'fa-shapes'], [/musique|music/, 'fa-music']
];
const ICON_PICK = ['fa-swords', 'fa-crown', 'fa-dragon', 'fa-skull', 'fa-ghost', 'fa-heart-crack', 'fa-leaf', 'fa-sun',
  'fa-moon', 'fa-cloud-moon', 'fa-cloud-rain', 'fa-snowflake', 'fa-fire', 'fa-bolt', 'fa-wand-sparkles', 'fa-hat-wizard',
  'fa-dungeon', 'fa-chess-queen', 'fa-feather', 'fa-gear', 'fa-robot', 'fa-user-astronaut', 'fa-rocket', 'fa-satellite',
  'fa-radiation', 'fa-city', 'fa-building', 'fa-school', 'fa-torii-gate', 'fa-mountain-sun', 'fa-tree', 'fa-water',
  'fa-sun-plant-wilt', 'fa-music', 'fa-compact-disc', 'fa-headphones', 'fa-guitar', 'fa-drum', 'fa-radio', 'fa-film',
  'fa-gamepad', 'fa-masks-theater', 'fa-person-running', 'fa-people-group', 'fa-explosion', 'fa-burst', 'fa-gun',
  'fa-door-open', 'fa-bell', 'fa-car-side', 'fa-train', 'fa-plane', 'fa-helicopter', 'fa-shoe-prints', 'fa-wave-square',
  'fa-earth-europe', 'fa-star', 'fa-gem', 'fa-shield-halved', 'fa-user-secret', 'fa-eye', 'fa-heart'];

/* ---------- utilitaires ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const EMOJI = /[\p{Extended_Pictographic}\u{1F7E0}-\u{1F7EB}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu;
/* Les calculs communs sont partagés le temps d'un rendu. */
let _pass = null;
function inPass(fn) {
  if (_pass) return fn();
  _pass = { strip: game.settings.get(ID, 'stripEmoji'), pf: null };
  try { return fn(); } finally { _pass = null; }
}
const clean = s => ((_pass ? _pass.strip : game.settings.get(ID, 'stripEmoji')) ? String(s ?? '').replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim() : String(s ?? ''));
const iconCls = ic => (/\bfa-(solid|regular|light|thin|duotone|brands|sharp)\b/.test(ic) ? ic : `fa-solid ${ic}`);
const guessIcon = name => { const n = norm(name); for (const [re, ic] of ICONS) if (re.test(n)) return ic; return ''; };
const skey = (p, s) => `${p.id}.${s.id}`;
const fmtT = t => { t = Math.max(0, Math.floor(Number(t) || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const hexOf = c => { const s = String(c ?? ''); return /^#[0-9a-f]{6}$/i.test(s) ? s : (/^#[0-9a-f]{3}$/i.test(s) ? '#' + [...s.slice(1)].map(x => x + x).join('') : '#3b4266'); };
const colorOf = f => { const c = f?.color; return c ? (c.css ?? String(c)) : ''; };
const isPlaylistDir = app => (app?.documentName ?? app?.constructor?.documentName ?? app?.collection?.documentName) === 'Playlist';
const elOf = t => (t instanceof HTMLElement ? t : t?.[0] ?? t);
function topFolder(doc) { let c = doc?.folder; if (!c) return null; while (c.folder) c = c.folder; return c; }
function pathOf(doc) { const a = []; let c = doc?.folder; while (c) { a.unshift(clean(c.name)); c = c.folder; } return a.join(' › '); }
function inFolder(doc, f) { let c = doc?.folder; while (c) { if (c.id === f.id) return true; c = c.folder; } return false; }

/* ---------- données ---------- */
let _store = null;
function normalizeStore(raw) {
  const s = foundry.utils.deepClone(raw || {});
  for (const k of ['folders', 'playlists', 'sounds']) s[k] ??= {};
  s.tags ??= s.v ? {} : foundry.utils.deepClone(SEED_TAGS);
  return s;
}
const store = () => (_store ??= normalizeStore(game.settings.get(ID, 'store')));
async function saveStore(mut) {
  return withLock(`set:${ID}.store`, async () => {
    const s = normalizeStore(game.settings.get(ID, 'store'));
    await mut(s); s.v = STORE_V;
    await game.settings.set(ID, 'store', s);
  });
}
const plRec = id => store().playlists[id] ?? {};
const sRec = key => store().sounds[key] ?? {};
const tagInfo = n => store().tags[n] ?? { group: 'Autre', color: '#8d99ae' };
function implicitTags(p) {
  const t = []; const top = topFolder(p);
  if (top) t.push({ g: 'Catégorie', n: clean(top.name), color: colorOf(top) || '#8d99ae' });
  if (top && /licen/.test(norm(top.name))) t.push({ g: 'Licence', n: clean(p.name), color: '#c77dff' });
  return t;
}
function effTags(p, s) {
  const out = new Map();
  for (const t of implicitTags(p)) out.set(`${t.g}|${t.n}`, t);
  for (const n of [...(plRec(p.id).tags ?? []), ...(s ? sRec(skey(p, s)).tags ?? [] : [])]) {
    const i = tagInfo(n); out.set(`${i.group}|${n}`, { g: i.group, n, color: i.color });
  }
  return [...out.values()];
}
/* Récents reste local à la session, sans comptage ni écriture réseau. */
const recent = new Map();
let playIndex = 0;
const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
/* dossiers contenant une playlist en cours (calculé une fois par passage) */
function playingFolders() {
  const build = () => { const set = new Set(); for (const p of game.playlists.playing) { let c = p.folder; while (c) { set.add(c.id); c = c.folder; } } return set; };
  return _pass ? (_pass.pf ??= build()) : build();
}
function visibleToPlayers(p) {
  if (plRec(p.id).hidePlayers) return false;
  const top = topFolder(p); const map = game.settings.get(ID, 'playerFolders') || {};
  const k = top ? top.id : '_root';
  if (k in map) return !!map[k];
  return !(top && /sfx|ambient|ambiance/.test(norm(top.name)));
}

/* ---------- habillage ---------- */
let _dc = new Map();
/* Les anciens réglages de couleur sont ignorés à l'écran et conservés dans le monde. */
const DECOR_FIELDS = ['img', 'op', 'x', 'y', 'icon', 'bgIcon'];
const DEF = { img: '', op: 45, x: 50, y: 50, icon: '', bgIcon: '' };
function applyOwn(d, own) {
  for (const k of DECOR_FIELDS) if (own?.[k] != null && own[k] !== '') d[k] = own[k];
  return d;
}
function folderDecor(f, withOwn = true) {
  const ck = `f${f.id}${withOwn ? '' : '~'}`; if (_dc.has(ck)) return _dc.get(ck);
  const par = f.folder ? folderDecor(f.folder) : null;
  const d = { ...DEF, ...par, icon: guessIcon(f.name) || par?.icon || 'fa-folder-open',
    accent: colorOf(f) || par?.accent || '#3b4266' };
  if (withOwn) applyOwn(d, store().folders[f.id]);
  if (!d.bgIcon) d.bgIcon = d.icon;
  _dc.set(ck, d); return d;
}
function playlistDecor(p, withOwn = true) {
  const ck = `p${p.id}${withOwn ? '' : '~'}`; if (_dc.has(ck)) return _dc.get(ck);
  const par = p.folder ? folderDecor(p.folder) : { ...DEF, icon: 'fa-music', bgIcon: 'fa-music', accent: '#8d99ae' };
  const d = { ...par, icon: guessIcon(p.name) || par.icon };
  if (withOwn) applyOwn(d, plRec(p.id).decor);
  _dc.set(ck, d); return d;
}
const hasImg = d => d.img && d.img !== 'none';
function setVars(el, d) {
  el.style.setProperty('--sbm-accent', d.accent);
  el.style.setProperty('--sbm-op', String(d.op / 100));
  el.style.setProperty('--sbm-pos', `${d.x}% ${d.y}%`);
  lzSet(el, '--sbm-img', hasImg(d) ? String(d.img) : '');   /* chargée seulement quand la carte est visible */
}
const varsAttr = d => {
  const parts = [`--sbm-accent:${d.accent}`, `--sbm-op:${d.op / 100}`, `--sbm-pos:${d.x}% ${d.y}%`];
  return parts.join(';');
};
const layersHTML = d => `${hasImg(d) ? '<span class="sbm-bg sbm-x"></span>' : ''}<span class="sbm-wm sbm-x ${esc(iconCls(d.bgIcon))}"></span>`;
const EQ = '<span class="sbm-eq"><i></i><i></i><i></i></span>';   /* animé : seulement sur la piste en cours et le lecteur */
const EQS = '<span class="sbm-eqs fa-solid fa-volume-high"></span>';   /* fixe : dossiers et playlists qui contiennent la lecture */
function mk(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
/* Un seul branchement par liste. Ne pas intercepter les contrôles natifs de lecture. */
const wiredTrees = new WeakSet();
function btn(action, cls, icon, tip) {
  return mk(`<button type="button" class="sbm-x ${cls === 'sbm-check' ? cls : 'sbm-b ' + cls}" data-sbm-action="${action}" data-tooltip="${esc(tip)}" aria-label="${esc(tip)}"><i class="${icon}"></i></button>`);
}
function wireTree(list, root) {
  if (wiredTrees.has(list)) return;
  wiredTrees.add(list);
  const handle = ev => {
    const b = ev.target.closest('[data-sbm-action]');
    if (!b || !game.user.isGM || !root.classList.contains('sbm')) return;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type === 'dblclick') return;
    const key = b.closest('[data-sbm-sel]')?.dataset.sbmSel;
    if (!key) return;
    const [k, id] = key.split(':');
    switch (b.dataset.sbmAction) {
      case 'select': return toggleSel(key, ev.shiftKey, root);
      case 'fav': return toggleFav([{ k, id }]);
      case 'tags': return openTags([{ k, id }]);
      case 'all': { const p = game.playlists.get(id); if (p) selectSounds(p); }
    }
  };
  list.addEventListener('click', handle, true);
  list.addEventListener('dblclick', handle, true);
}

/* ---------- état de l'interface (MJ) ---------- */
const F = { text: '', tags: new Set(), mode: '', favTop: '', drawer: false, open: new Set(['Mood', 'Univers']) };
let selectMode = false; const SEL = new Set(); let anchor = null;
function dirApps() {
  const out = new Set(); if (ui.playlists?.rendered) out.add(ui.playlists);
  for (const app of foundry.applications.instances?.values?.() ?? []) if (isPlaylistDir(app) && app.rendered) out.add(app);
  return [...out];
}
let viewRevision = 0;
function refreshAll() {
  _dc = new Map(); viewRevision++;
  inPass(() => { for (const app of dirApps()) enhance(app, app.element); NP.schedule(); });
}
function reorderAll() {
  inPass(() => {
    for (const { element: root } of dirApps()) {
      if (!root?.classList.contains('sbm')) continue;
      const list = root.querySelector(':scope > .directory-list'); if (!list) continue;
      const sort = root.querySelector('.sbm-sort select'); if (sort) sort.value = sortMode();
      saveScroll(root); orderAll(list); Hooks.callAll('sbmTree', root); restoreScroll(root);
    }
  });
}

/* ---------- position de défilement ----------
 * Foundry v13 redessine la liste à chaque lecture : la position est notée avant le rendu (hook preRender
 * + écoute du défilement en secours) puis remise après l'habillage, et encore à l'image suivante. */
const SCR = new WeakMap(); const SCR_SEL = [':scope > .directory-list', ':scope > .sbm-view'];
function scrollSt(root) { let o = SCR.get(root); if (!o) SCR.set(root, o = { pos: [null, null], hold: 0, w: false }); return o; }
const scrollHeld = o => o.hold && Date.now() - o.hold < 1500;
function saveScroll(root) { const o = scrollSt(root); SCR_SEL.forEach((sel, i) => { const e = root.querySelector(sel); if (e) o.pos[i] = e.scrollTop; }); }
function watchScroll(root) {
  const o = scrollSt(root); if (o.w) return; o.w = true;
  root.addEventListener('scroll', ev => { if (scrollHeld(o)) return; const t = ev.target; if (t?.parentElement !== root) return;
    const i = t.classList.contains('directory-list') ? 0 : t.classList.contains('sbm-view') ? 1 : -1; if (i > -1) o.pos[i] = t.scrollTop; }, { capture: true, passive: true });
}
function restoreScroll(root) {
  const o = SCR.get(root); if (!o) return;
  const go = () => SCR_SEL.forEach((sel, i) => { const e = root.querySelector(sel); const v = o.pos[i]; if (e && v != null && Math.abs(e.scrollTop - v) > 1) e.scrollTop = v; });
  go(); requestAnimationFrame(() => { go(); o.hold = 0; });
}

/* ---------- onglet Playlists ---------- */
/* fromRender : appelé par le hook de rendu (la position a été notée avant) ; options.parts sans « directory » → la liste n'a pas été redessinée */
function enhance(app, root, options, fromRender = false) {
  if (!root) return;
  if (!game.settings.get(ID, 'enabled')) {
    root.classList.remove('sbm', 'sbm-gm', 'sbm-select', 'sbm-viewing');
    for (const e of root.querySelectorAll(':scope > .sbm-view, :scope > .sbm-bar, :scope > .sbm-selbar')) e.remove();
    return;
  }
  const so = scrollSt(root); watchScroll(root);
  if (fromRender) so.hold ||= Date.now(); else saveScroll(root);
  inPass(() => {
    root.classList.add('sbm');
    root.classList.toggle('sbm-gm', game.user.isGM);
    root.classList.toggle('sbm-select', selectMode && game.user.isGM);
    if (game.user.isGM) ensureBar(root);
    const list = root.querySelector(':scope > .directory-list'); const parts = options?.parts;
    const keep = list?.dataset.sbmDone && Array.isArray(parts) && parts.length && !parts.includes('directory');
    if (!keep) decorateTree(root);
    decoratePlaying(root);
    if (game.user.isGM) { renderView(root); ensureSelBar(root); }
  });
  Hooks.callAll('sbmTree', root);   /* 1.40 : vue codex des dossiers */
  restoreScroll(root);
}
function decorateTree(root) {
  const list = root.querySelector(':scope > .directory-list'); if (!list) return;
  /* 1.35.3 : une playlist dont rien n'a changé (même contenu venu de Foundry, même habillage) est gardée telle quelle : ni défaite ni refaite */
  const gm = game.user.isGM; const pf = playingFolders();
  if (gm) wireTree(list, root);
  for (const li of list.querySelectorAll('li.folder')) {
    const f = game.folders.get(li.dataset.folderId); const h = li.querySelector(':scope > header'); if (!f || !h) continue;
    if (h.classList.contains('sbm-fcard')) h.querySelectorAll('.sbm-x').forEach(e => e.remove());
    const d = folderDecor(f); h.classList.add('sbm-card', 'sbm-fcard'); setVars(h, d);
    li.dataset.sbmSel = `folder:${f.id}`; li.classList.toggle('sbm-sel', SEL.has(li.dataset.sbmSel));
    h.insertAdjacentHTML('afterbegin', layersHTML(d));
    const nm = h.querySelector('.folder-name');
    if (nm) {
      nm.textContent = clean(f.name);   /* 1.40 : la vue codex y écrit un nom court */
      nm.before(mk(`<span class="sbm-ic sbm-x ${esc(iconCls(d.icon))}"></span>`));
      const own = gm && hasOwn('f', f.id), playing = pf.has(f.id);
      if (own || playing) nm.after(mk(`<span class="sbm-meta sbm-x">${own ? '<span class="sbm-defm fa-solid fa-sliders" data-tooltip="Réglages par défaut propres à ce dossier"></span>' : ''}${playing ? EQS : ''}</span>`));
    }
    if (gm && selectMode) h.prepend(selCheck());
  }
  for (const li of list.querySelectorAll('li.playlist')) {
    if (li._sbmKeep) { li._sbmKeep = false; continue; }
    if (li.dataset.sbmSel) li.querySelectorAll('.sbm-x').forEach(e => e.remove());
    const p = game.playlists.get(li.dataset.entryId); const h = li.querySelector(':scope > header'); if (!p || !h) continue;
    const d = playlistDecor(p); const rec = plRec(p.id);
    h.classList.add('sbm-card', 'sbm-pcard'); setVars(h, d); li.style.setProperty('--sbm-accent', d.accent);
    li.dataset.sbmSel = `playlist:${p.id}`; li.classList.toggle('sbm-sel', SEL.has(li.dataset.sbmSel));
    li.classList.toggle('sbm-fav', !!rec.fav);
    h.insertAdjacentHTML('afterbegin', layersHTML(d));
    const exp = h.querySelector(':scope > i.expand');
    const ic = mk(`<span class="sbm-ic sbm-x ${esc(iconCls(d.icon))}"></span>`);
    exp ? exp.after(ic) : h.prepend(ic);
    const lab = h.querySelector('.playlist-name');
    if (lab) {
      const first = [...lab.childNodes].find(n => n.nodeType === 3);
      if (first) first.textContent = clean(first.textContent);
      const tags = (rec.tags ?? []).slice(0, 5);
      lab.append(mk(`<small class="sbm-sub sbm-x">${p.playing ? EQS : ''}<span>${p.sounds.size} piste${p.sounds.size > 1 ? 's' : ''}</span>`
        + `${tags.map(n => `<i class="sbm-dot" style="--c:${esc(tagInfo(n).color)}" data-tooltip="${esc(n)}"></i>`).join('')}`
        + `${gm && rec.hidePlayers ? '<i class="fa-solid fa-eye-slash" data-tooltip="Caché aux joueurs"></i>' : ''}`
        + `${gm && hasOwn('p', p.id) ? '<i class="sbm-defm fa-solid fa-sliders" data-tooltip="Réglages par défaut propres à cette playlist"></i>' : ''}${gm && isPLocked(p.id) ? '<i class="sbm-defm fa-solid fa-lock" data-tooltip="Réglages verrouillés"></i>' : ''}`
        + '</small>'));
    }
    if (gm) {
      if (selectMode) h.prepend(selCheck());
      const ctl = h.querySelector('.playlist-controls') ?? h;
      ctl.prepend(btn('tags', 'sbm-tool', 'fa-solid fa-tags', 'Étiquettes'));
      if (selectMode) ctl.prepend(btn('all', 'sbm-selonly', 'fa-solid fa-list-check', 'Cocher toutes ses pistes'));
      ctl.prepend(btn('fav', `sbm-star ${rec.fav ? 'on' : ''}`, `${rec.fav ? 'fa-solid' : 'fa-regular'} fa-star`, 'Favori'));
    }
    for (const sound of li.querySelectorAll('.playlist-sounds > li.sound')) decorSound(sound, gm);
  }
  orderAll(list); list.dataset.sbmDone = '1'; KEEP_DC = _dc;
}
/* 1.35.3 — NE PLUS TOUT REDESSINER. À chaque modification (lecture, arrêt, nom, ajout…) Foundry refabrique toute la liste.
 * Juste avant qu'elle remplace l'ancienne, on compare playlist par playlist ce que Foundry vient de fabriquer avec ce qu'il avait
 * fabriqué la fois d'avant : si c'est identique, on remet l'ANCIEN élément (déjà habillé, images déjà affichées) à la place du neuf.
 * Seule la playlist réellement touchée est refaite et rhabillée. Si l'habillage a changé entre-temps (couleurs, icônes…), rien n'est gardé. */
let KEEP_DC = null;
function reuseUnchanged(result, content) {
  const fresh = result?.directory; if (!(fresh instanceof HTMLElement) || !game.settings.get(ID, 'enabled')) return;
  const old = content?.querySelector?.('[data-application-part="directory"]');
  const prev = new Map(); if (old?.dataset.sbmDone && KEEP_DC === _dc) for (const li of old.querySelectorAll('li.playlist[data-entry-id]')) if (li._sbmSig) prev.set(li.dataset.entryId, li);
  for (const li of fresh.querySelectorAll('li.playlist[data-entry-id]')) { const sig = li.outerHTML; const o = prev.get(li.dataset.entryId);
    if (o && o._sbmSig === sig) { o._sbmKeep = true; li.replaceWith(o); } else li._sbmSig = sig; }
}
function decorSound(li, gm) {
  const p = game.playlists.get(li.dataset.playlistId); const s = p?.sounds.get(li.dataset.soundId);
  const h = li.querySelector(':scope > header'); if (!s || !h) return;
  const key = skey(p, s); const rec = sRec(key);
  li.dataset.sbmSel = `sound:${key}`; li.classList.toggle('sbm-sel', SEL.has(li.dataset.sbmSel));
  li.classList.toggle('sbm-fav', !!rec.fav); li.classList.add('sbm-s');
  const lab = h.querySelector('label'); if (lab) lab.textContent = clean(lab.textContent);
  li.classList.toggle('sbm-on', !!s.playing); li.classList.toggle('sbm-loop', !!s.repeat);
  if (s.playing) lab?.before(mk(`<span class="sbm-x sbm-seq">${EQ}</span>`));
  const extra = `${gm && isLocked(p.id, s.id) ? '<i class="sbm-defm fa-solid fa-lock" data-tooltip="Verrouillée : les réglages par défaut ne la modifient pas"></i>' : ''}${(rec.tags ?? []).slice(0, 4).map(n => `<i class="sbm-dot" style="--c:${esc(tagInfo(n).color)}" data-tooltip="${esc(n)}"></i>`).join('')}`;
  if (extra) lab?.after(mk(`<span class="sbm-marks sbm-x">${extra}</span>`));
  if (gm) {
    lab?.before(btn('fav', `sbm-star ${rec.fav ? 'on' : ''}`, `${rec.fav ? 'fa-solid' : 'fa-regular'} fa-star`, 'Favori'));
    if (selectMode) h.prepend(selCheck());
    h.querySelector('.sound-controls')?.prepend(btn('tags', 'sbm-tool', 'fa-solid fa-tags', 'Étiquettes'));
  }
}
function decoratePlaying(root) {
  const cp = root.querySelector(':scope > .currently-playing'); if (!cp) return;
  cp.querySelectorAll('.sbm-x').forEach(e => e.remove());
  for (const li of cp.querySelectorAll('li.sound')) {
    const p = game.playlists.get(li.dataset.playlistId); if (!p) continue;
    const d = playlistDecor(p); li.classList.add('sbm-card', 'sbm-cp'); setVars(li, d);
    li.insertAdjacentHTML('afterbegin', layersHTML(d));
    const ic = li.querySelector(':scope > header > i'); if (ic) ic.className = `sbm-cpic ${iconCls(d.icon)}`;
    const lab = li.querySelector(':scope > header > label');
    if (lab) { lab.textContent = clean(lab.textContent); lab.append(mk(`<small class="sbm-x sbm-cpl">${esc(clean(p.name))}</small>`)); }
  }
}
function orderAll(list) {
  const mode = sortMode(); const favFirst = game.settings.get(ID, 'favFirst');
  const rank = (li, i) => { const val = String(i); if (li.style.order !== val) li.style.order = val; };
  const cmp = (a, b) => b.fav - a.fav || (mode === 'alpha' ? collator.compare(a.name, b.name) : b.last - a.last);
  for (const ol of [list, ...list.querySelectorAll('ol.subdirectory, ol.playlist-sounds')]) {
    const ent = []; let fi = 0, i = 0;
    for (const li of ol.children) {
      if (li.classList.contains('folder')) { rank(li, fi++); continue; }
      const pl = li.classList.contains('playlist');
      if (!pl && !li.classList.contains('sound')) continue;
      const key = pl ? li.dataset.entryId : `${li.dataset.playlistId}.${li.dataset.soundId}`;
      const fav = favFirst && li.classList.contains('sbm-fav') ? 1 : 0;
      // Deux rangs suffisent. À rang égal flex conserve l'ordre de Foundry.
      if (mode === 'core') { rank(li, 1001 - fav); continue; }
      let name = '';
      if (mode === 'alpha') {
        const doc = pl ? game.playlists.get(key) : game.playlists.get(li.dataset.playlistId)?.sounds.get(li.dataset.soundId);
        name = clean(doc?.name);
      }
      ent.push({ li, name, fav, last: recent.get(key) ?? 0 });
    }
    for (const e of ent.sort(cmp)) rank(e.li, 1000 + i++);
  }
}


/* ---------- sélection ---------- */
/* Le mode de sélection ne doit pas reconstruire les cartes, le lecteur ou les résultats. */
function switchSelection(on) {
  selectMode = on;
  if (!on) { SEL.clear(); anchor = null; }
  for (const { element: root } of dirApps()) {
    if (!root?.classList.contains('sbm')) continue;
    root.classList.toggle('sbm-select', on);
    root.querySelector('.sbm-bar [data-t="select"]')?.classList.toggle('on', on);
    const list = root.querySelector(':scope > .directory-list');
    if (!list) continue;
    if (on) {
      for (const li of list.querySelectorAll('li[data-sbm-sel]')) {
        const h = li.querySelector(':scope > header');
        if (!h || h.querySelector(':scope > .sbm-check')) continue;
        h.prepend(selCheck());
        if (li.classList.contains('playlist')) {
          (h.querySelector('.playlist-controls') ?? h).prepend(btn('all', 'sbm-selonly', 'fa-solid fa-list-check', 'Cocher toutes ses pistes'));
        }
      }
      ensureSelBar(root);
    } else {
      list.querySelectorAll('[data-sbm-action="select"], [data-sbm-action="all"]').forEach(el => el.remove());
      root.querySelectorAll('.sbm-sel').forEach(el => el.classList.remove('sbm-sel'));
    }
  }
}
function selCheck() {
  return btn('select', 'sbm-check', 'fa-solid fa-check', 'Sélectionner (Maj = plage)');
}
function visibleEl(e) { return e.getBoundingClientRect().height > 0; }
function toggleSel(id, shift, root) {
  const kind = id.split(':')[0];
  if (shift && anchor && anchor.split(':')[0] === kind) {
    const els = [...root.querySelectorAll(`[data-sbm-sel^="${kind}:"]`)]
      .map(e => ({ e, rect: e.getBoundingClientRect() })).filter(x => x.rect.height > 0)
      .sort((a, b) => a.rect.top - b.rect.top).map(x => x.e);
    const ids = els.map(e => e.dataset.sbmSel); let i1 = ids.indexOf(anchor), i2 = ids.indexOf(id);
    if (i1 > -1 && i2 > -1) { if (i1 > i2) [i1, i2] = [i2, i1]; for (let i = i1; i <= i2; i++) SEL.add(ids[i]); }
    else SEL.add(id);
  } else if (SEL.has(id)) SEL.delete(id); else SEL.add(id);
  anchor = id; syncSel(shift ? null : id);
}
function syncSel(id = null) {
  for (const app of dirApps()) {
    const root = app.element;
    root.querySelectorAll(id ? `[data-sbm-sel="${id}"]` : '[data-sbm-sel]').forEach(e => e.classList.toggle('sbm-sel', SEL.has(e.dataset.sbmSel)));
    ensureSelBar(root);
  }
}
/* Tout : les pistes visibles (playlists dépliées ou vue filtrée) ; à défaut, les playlists visibles. */
function selectAllVisible(root) {
  const vis = k => [...root.querySelectorAll(`[data-sbm-sel^="${k}:"]`)].filter(visibleEl).map(e => e.dataset.sbmSel);
  const sounds = vis('sound');
  const ids = sounds.length ? sounds : vis('playlist');
  if (!ids.length) return ui.notifications.info('Rien de visible à sélectionner : déplie une playlist ou filtre d\'abord.');
  ids.forEach(id => SEL.add(id)); syncSel();
}
function selectSounds(p) { for (const s of p.sounds) SEL.add(`sound:${skey(p, s)}`); syncSel(); }
const selTargets = kinds => [...SEL].map(x => { const [k, ...r] = x.split(':'); return { k, id: r.join(':') }; }).filter(t => !kinds || kinds.includes(t.k));
function ensureSelBar(root) {
  if (!selectMode) return;
  let bar = root.querySelector(':scope > .sbm-selbar');
  if (!bar) {
    bar = mk(`<div class="sbm-selbar"><div class="sbm-selcount"></div><div class="sbm-selbtns">
      <a class="sbm-sb" data-a="tags"><i class="fa-solid fa-tags"></i>Étiquettes</a>
      <a class="sbm-sb" data-a="fav"><i class="fa-solid fa-star"></i>Favori</a>
      <a class="sbm-sb" data-a="unfav"><i class="fa-regular fa-star"></i>Retirer</a>
      <a class="sbm-sb" data-a="decor"><i class="fa-solid fa-palette"></i>Habillage</a>
      <a class="sbm-sb" data-a="hide"><i class="fa-solid fa-eye-slash"></i>Cacher</a>
      <a class="sbm-sb" data-a="show"><i class="fa-solid fa-eye"></i>Montrer</a>
      <a class="sbm-sb" data-a="fade"><i class="fa-solid fa-wave-square"></i>Fondu</a>
      <a class="sbm-sb" data-a="all"><i class="fa-solid fa-check-double"></i>Tout</a>
      <a class="sbm-sb" data-a="clear"><i class="fa-solid fa-eraser"></i>Vider</a>
      <a class="sbm-sb sbm-done" data-a="done"><i class="fa-solid fa-check"></i>Terminer</a></div></div>`);
    bar.addEventListener('click', ev => {
      const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return; ev.preventDefault();
      if (a === 'tags') { const t = selTargets(['sound', 'playlist']); if (t.length) openTags(t); }
      if (a === 'fav') { const t = selTargets(['sound', 'playlist']); if (t.length) toggleFav(t, true); }
      if (a === 'unfav') { const t = selTargets(['sound', 'playlist']); if (t.length) toggleFav(t, false); }
      if (a === 'decor') { const t = selTargets(['folder', 'playlist']); if (t.length) openDecor(t); }
      if (a === 'hide' || a === 'show') { const t = selTargets(['playlist']); if (t.length) setHidden(t, a === 'hide'); }
      if (a === 'fade') { const t = selTargets(['sound', 'playlist']); if (t.length) toggleFadeOn(t); }
      if (a === 'all') selectAllVisible(root);
      if (a === 'clear') { SEL.clear(); anchor = null; syncSel(); }
      if (a === 'done') switchSelection(false);
    });
    root.append(bar);
  }
  const n = { folder: 0, playlist: 0, sound: 0 };
  for (const key of SEL) n[key.slice(0, key.indexOf(':'))]++;
  const parts = [n.folder && `${n.folder} dossier${n.folder > 1 ? 's' : ''}`, n.playlist && `${n.playlist} playlist${n.playlist > 1 ? 's' : ''}`, n.sound && `${n.sound} piste${n.sound > 1 ? 's' : ''}`].filter(Boolean);
  bar.querySelector('.sbm-selcount').textContent = parts.length ? parts.join(' · ') : 'Coche des dossiers, playlists ou pistes (Maj = plage)';
  const en = (a, ok) => bar.querySelector(`[data-a="${a}"]`).classList.toggle('off', !ok);
  en('tags', n.playlist + n.sound > 0); en('fav', n.playlist + n.sound > 0); en('unfav', n.playlist + n.sound > 0);
  en('decor', n.folder + n.playlist > 0); en('hide', n.playlist > 0); en('show', n.playlist > 0); en('clear', SEL.size > 0); en('fade', n.playlist + n.sound > 0);
}

/* ---------- barre d'outils + vues ---------- */
const SORTS = { core: 'Ordre Foundry', alpha: 'A → Z', recent: 'Récents de la session' };
function sortMode() {
  const key = game.settings.get(ID, 'sortMode');
  return Object.hasOwn(SORTS, key) ? key : 'core';
}
function ensureBar(root) {
  let bar = root.querySelector(':scope > .sbm-bar');
  if (!game.settings.get(ID, 'tools')) { bar?.remove(); return; }
  if (!bar) {
    bar = mk(`<div class="sbm-bar">
      <div class="sbm-r1"><label class="sbm-search"><i class="fa-solid fa-magnifying-glass"></i><input type="text" placeholder="Pistes, playlists, étiquettes…" autocomplete="off" spellcheck="false"><a class="sbm-b sbm-clear" data-tooltip="Tout effacer"><i class="fa-solid fa-xmark"></i></a></label>
      <a class="sbm-ib" data-t="select" data-tooltip="Sélection simple / multiple"><i class="fa-solid fa-list-check"></i></a>
      <a class="sbm-ib" data-t="config" data-tooltip="Réglages"><i class="fa-solid fa-sliders"></i></a></div>
      <div class="sbm-r2"><a class="sbm-tb" data-t="fav"><i class="fa-solid fa-star"></i>Favoris</a>
      <a class="sbm-tb" data-t="tags"><i class="fa-solid fa-tags"></i>Étiquettes<b class="sbm-n"></b></a>
      <label class="sbm-sort" data-tooltip="Tri des playlists et des pistes"><i class="fa-solid fa-arrow-down-short-wide"></i><select>${Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
      <div class="sbm-drawer"></div></div>`);
    const input = bar.querySelector('input'); let deb;
    input.addEventListener('input', () => {
      clearTimeout(deb);
      deb = setTimeout(() => { if (!bar.isConnected) return; F.text = input.value.trim(); renderViews(); }, 140);
    });
    input.addEventListener('keydown', ev => { if (ev.key === 'Escape') { input.value = ''; F.text = ''; renderViews(); } ev.stopPropagation(); });
    bar.querySelector('.sbm-clear').addEventListener('click', ev => { ev.preventDefault(); input.value = ''; F.text = ''; F.tags.clear(); F.mode = ''; F.favTop = ''; renderViews(); });
    bar.querySelector('select').addEventListener('change', ev => game.settings.set(ID, 'sortMode', ev.target.value));
    bar.addEventListener('click', ev => {
      const t = ev.target.closest('[data-t]')?.dataset.t; const chip = ev.target.closest('[data-chip]'); const grp = ev.target.closest('[data-grp]');
      if (chip) { ev.preventDefault(); const k = chip.dataset.chip; F.tags.has(k) ? F.tags.delete(k) : F.tags.add(k); renderViews(); return; }
      if (grp) { ev.preventDefault(); const g = grp.dataset.grp; F.open.has(g) ? F.open.delete(g) : F.open.add(g); renderViews(); return; }
      if (!t) return; ev.preventDefault();
      if (t === 'fav') { F.mode = F.mode === 'fav' ? '' : 'fav'; F.favTop = ''; }
      if (t === 'tags') F.drawer = !F.drawer;
      if (t === 'select') { switchSelection(!selectMode); return; }
      if (t === 'config') { openConfig(); return; }
      renderViews();
    });
    const head = root.querySelector(':scope > .directory-header');
    head ? head.after(bar) : root.prepend(bar);
  }
  const input = bar.querySelector('input'); if (document.activeElement !== input) input.value = F.text;
  bar.querySelector('select').value = sortMode();
  bar.querySelector('[data-t="fav"]').classList.toggle('on', F.mode === 'fav');
  bar.querySelector('[data-t="tags"]').classList.toggle('on', F.drawer || F.tags.size > 0);
  bar.querySelector('[data-t="select"]').classList.toggle('on', selectMode);
  bar.querySelector('.sbm-n').textContent = F.tags.size ? String(F.tags.size) : '';
  bar.querySelector('.sbm-drawer').innerHTML = drawerHTML();
}
function allTagGroups() {
  const groups = new Map(); const add = (g, n, color) => { if (!groups.has(g)) groups.set(g, new Map()); groups.get(g).set(n, color); };
  for (const f of game.folders.filter(f => f.type === 'Playlist' && !f.folder)) add('Catégorie', clean(f.name), colorOf(f) || '#8d99ae');
  for (const [n, i] of Object.entries(store().tags)) add(i.group || 'Autre', n, i.color);
  for (const p of game.playlists) { const top = topFolder(p); if (top && /licen/.test(norm(top.name))) add('Licence', clean(p.name), '#c77dff'); }
  const order = ['Mood', 'Univers', 'Catégorie', 'Style', 'Licence', 'Autre'];
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}
function drawerHTML() {
  const chip = (g, n, c) => `<a class="sbm-chip ${F.tags.has(`${g}|${n}`) ? 'on' : ''}" data-chip="${esc(`${g}|${n}`)}" style="--c:${esc(c)}">${esc(n)}</a>`;
  if (!F.drawer) {
    if (!F.tags.size) return '';
    return `<div class="sbm-chips">${[...F.tags].map(k => { const [g, ...r] = k.split('|'); const n = r.join('|'); const c = g === 'Licence' ? '#c77dff' : (store().tags[n]?.color ?? '#8d99ae'); return chip(g, n, c); }).join('')}</div>`;
  }
  return allTagGroups().map(([g, m]) => {
    const act = [...m.keys()].filter(n => F.tags.has(`${g}|${n}`)).length; const open = F.open.has(g);
    return `<div class="sbm-grp"><a class="sbm-gh" data-grp="${esc(g)}"><i class="fa-solid fa-angle-${open ? 'down' : 'right'}"></i>${esc(g)}<span>${m.size}${act ? ` · ${act} actif${act > 1 ? 's' : ''}` : ''}</span></a>`
      + `${open ? `<div class="sbm-chips">${[...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fr')).map(([n, c]) => chip(g, n, c)).join('')}</div>` : ''}</div>`;
  }).join('');
}
function renderViews() { inPass(() => { for (const app of dirApps()) { if (game.user.isGM) { ensureBar(app.element); renderView(app.element); } } }); }
function matchSound(p, s, tagsByGroup, words, path) {
  if (!tagsByGroup.size && !words.length) return true;
  const eff = effTags(p, s);
  for (const [g, names] of tagsByGroup) if (!eff.some(t => t.g === g && names.has(t.n))) return false;
  if (!words.length) return true;
  const hay = norm([s?.name, path, ...eff.map(t => t.n)].join(' '));
  return words.every(w => hay.includes(w));
}
function renderView(root) {
  const active = !!(F.text || F.tags.size || F.mode);
  root.classList.toggle('sbm-viewing', active);
  let view = root.querySelector(':scope > .sbm-view');
  if (!active) { view?.remove(); return; }
  if (!view) { view = mk('<div class="sbm-view"></div>'); wireView(view, root); }
  const list = root.querySelector(':scope > .directory-list');
  if (list && view.nextElementSibling !== list) list.before(view); else if (!list && !view.isConnected) root.append(view);
  const filter = JSON.stringify([viewRevision, F.text, [...F.tags], F.mode, F.favTop]);
  if (view._sbmFilter === filter) return;
  const tagsByGroup = new Map();
  for (const k of F.tags) { const [g, ...r] = k.split('|'); if (!tagsByGroup.has(g)) tagsByGroup.set(g, new Set()); tagsByGroup.get(g).add(r.join('|')); }
  const words = norm(F.text).split(/\s+/).filter(Boolean);
  const groups = new Map(); let rows = 0; const LIMIT = 400;
  const plays = [...game.playlists].map(p => ({ p, path: `${pathOf(p)} ${p.name}` }));
  plays.sort((a, b) => collator.compare(a.path, b.path));
  let head = '';
  const favTops = new Map();
  for (const { p, path } of plays) {
    const pr = plRec(p.id); const top = topFolder(p);
    if (F.mode === 'fav') {
      const favS = [...p.sounds].filter(s => sRec(skey(p, s)).fav);
      if (!pr.fav && !favS.length) continue;
      if (top) favTops.set(top.id, top); else favTops.set('_root', null);
      if (F.favTop && (top?.id ?? '_root') !== F.favTop) continue;
      const ss = favS.filter(s => matchSound(p, s, tagsByGroup, words, path));
      if (!ss.length && !(pr.fav && matchSound(p, null, tagsByGroup, words, path))) continue;
      if (rows < LIMIT || pr.fav) groups.set(p.id, { p, ss: ss.slice(0, Math.max(0, LIMIT - rows)) });
      rows += ss.length;
    } else {
      const ss = [...p.sounds].filter(s => matchSound(p, s, tagsByGroup, words, path));
      if (!ss.length) continue;
      if (rows < LIMIT) groups.set(p.id, { p, ss: ss.slice(0, LIMIT - rows) });
      rows += ss.length;
    }
  }
  const nS = [...groups.values()].reduce((a, g) => a + g.ss.length, 0);
  if (F.mode === 'fav') {
    const tops = [...favTops.entries()];
    head = `<div class="sbm-vhead"><i class="fa-solid fa-star"></i>Favoris · ${groups.size} playlist${groups.size > 1 ? 's' : ''} · ${nS} piste${nS > 1 ? 's' : ''}</div>`
      + `<div class="sbm-chips sbm-favtops"><a class="sbm-chip ${F.favTop ? '' : 'on'}" data-favtop="" style="--c:#ffd166">Tous</a>`
      + tops.map(([id, f]) => `<a class="sbm-chip ${F.favTop === id ? 'on' : ''}" data-favtop="${id}" style="--c:${esc(f ? colorOf(f) || '#8d99ae' : '#8d99ae')}">${esc(f ? clean(f.name) : 'Sans dossier')}</a>`).join('') + '</div>';
  } else {
    head = `<div class="sbm-vhead"><i class="fa-solid fa-filter"></i>${nS} piste${nS > 1 ? 's' : ''} dans ${groups.size} playlist${groups.size > 1 ? 's' : ''}${rows > LIMIT ? ` (affichage limité à ${LIMIT})` : ''}</div>`;
  }
  view.innerHTML = head + ([...groups.values()].map(g => groupHTML(g.p, g.ss)).join('') || '<p class="sbm-empty">Rien ne correspond.</p>');
  view._sbmFilter = filter;
  lazyScan(view);
}
function groupHTML(p, ss) {
  const d = playlistDecor(p); const pr = plRec(p.id); const id = `playlist:${p.id}`;
  return `<section class="sbm-grp-v" style="--sbm-accent:${d.accent}">
    <header class="sbm-card sbm-ghead ${SEL.has(id) ? 'sbm-sel' : ''}" data-sbm-sel="${id}" data-pid="${p.id}" style="${varsAttr(d)}"${hasImg(d) ? lzAttr('--sbm-img', String(d.img)) : ''}>${layersHTML(d)}
      <a class="sbm-check"><i class="fa-solid fa-check"></i></a><span class="sbm-ic ${esc(iconCls(d.icon))}"></span>
      <span class="sbm-gname"><b>${esc(clean(p.name))}</b><small>${p.playing ? EQS : ''}${esc(pathOf(p))}</small></span>
      <a class="sbm-b sbm-selonly" data-act="psel" data-tooltip="Cocher toutes ses pistes"><i class="fa-solid fa-list-check"></i></a>
      <a class="sbm-b sbm-star ${pr.fav ? 'on' : ''}" data-act="pfav" data-tooltip="Favori"><i class="${pr.fav ? 'fa-solid' : 'fa-regular'} fa-star"></i></a>
      <a class="sbm-b" data-act="${p.playing ? 'pstop' : 'pplay'}" data-tooltip="${p.playing ? 'Arrêter la playlist' : 'Lancer la playlist'}"><i class="fa-solid fa-${p.playing ? 'square' : 'play'}"></i></a>
    </header>${ss.length ? `<ol>${ss.map(s => rowHTML(p, s)).join('')}</ol>` : ''}</section>`;
}
function rowHTML(p, s) {
  const key = skey(p, s); const r = sRec(key); const id = `sound:${key}`;
  const paused = !s.playing && s.pausedTime;
  return `<li class="sbm-srow ${s.playing ? 'is-playing' : ''} ${paused ? 'is-paused' : ''} ${SEL.has(id) ? 'sbm-sel' : ''}" data-sbm-sel="${id}" data-pid="${p.id}" data-sid="${s.id}">
    <a class="sbm-check"><i class="fa-solid fa-check"></i></a>
    <a class="sbm-b sbm-star ${r.fav ? 'on' : ''}" data-act="sfav" data-tooltip="Favori"><i class="${r.fav ? 'fa-solid' : 'fa-regular'} fa-star"></i></a>
    <span class="sbm-sname">${s.playing ? EQ : ''}<span title="${esc(s.name)}">${esc(clean(s.name))}</span></span>
    <span class="sbm-marks">${(r.tags ?? []).slice(0, 4).map(n => `<i class="sbm-dot" style="--c:${esc(tagInfo(n).color)}" data-tooltip="${esc(n)}"></i>`).join('')}</span>
    <span class="sbm-sctl">
      <a class="sbm-b" data-act="stags" data-tooltip="Étiquettes"><i class="fa-solid fa-tags"></i></a>
      <a class="sbm-b sbm-rep ${s.repeat ? 'on' : ''}" data-act="repeat" data-tooltip="${s.repeat ? 'En boucle (cliquer pour arrêter la boucle)' : 'Lecture unique (cliquer pour boucler)'}"><i class="fa-solid fa-rotate"></i></a>
      ${s.playing ? '<a class="sbm-b" data-act="pause" data-tooltip="Pause"><i class="fa-solid fa-pause"></i></a>' : `<a class="sbm-b sbm-play" data-act="play" data-tooltip="${paused ? 'Reprendre' : 'Lancer'}"><i class="fa-solid fa-play"></i></a>`}
      ${s.playing || paused ? '<a class="sbm-b" data-act="stop" data-tooltip="Arrêter"><i class="fa-solid fa-square"></i></a>' : ''}
    </span></li>`;
}
function wireView(view, root) {
  view.addEventListener('click', async ev => {
    const fav = ev.target.closest('[data-favtop]');
    if (fav) { ev.preventDefault(); F.favTop = fav.dataset.favtop; renderViews(); return; }
    const host = ev.target.closest('[data-sbm-sel]'); if (!host) return;
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'psel') { ev.preventDefault(); const pp = game.playlists.get(host.dataset.pid); if (pp) selectSounds(pp); return; }
    if (selectMode && (!act || ev.target.closest('.sbm-check'))) { ev.preventDefault(); toggleSel(host.dataset.sbmSel, ev.shiftKey, root); return; }
    if (ev.target.closest('.sbm-check')) return;
    const p = game.playlists.get(host.dataset.pid); if (!p) return;
    const s = host.dataset.sid ? p.sounds.get(host.dataset.sid) : null;
    if (!act) return; ev.preventDefault();
    if (act === 'pfav') return toggleFav([{ k: 'playlist', id: p.id }]);
    if (act === 'pplay') return p.playAll();
    if (act === 'pstop') return p.stopAll();
    if (!s) return;
    if (act === 'sfav') return toggleFav([{ k: 'sound', id: skey(p, s) }]);
    if (act === 'stags') return openTags([{ k: 'sound', id: skey(p, s) }]);
    if (act === 'play') return p.playSound(s);
    if (act === 'pause') return s.update({ playing: false, pausedTime: s.sound?.currentTime ?? 0 });
    if (act === 'stop') return p.stopSound(s);
    if (act === 'repeat') return s.update({ repeat: !s.repeat });
  });
}

/* ---------- actions ---------- */
async function toggleFav(targets, force) {
  await saveStore(st => {
    const first = targets[0]; const cur = first.k === 'playlist' ? !!st.playlists[first.id]?.fav : !!st.sounds[first.id]?.fav;
    const val = force ?? !cur;
    for (const t of targets) {
      const bag = t.k === 'playlist' ? st.playlists : st.sounds;
      bag[t.id] = { ...(bag[t.id] ?? {}), fav: val }; if (!val) delete bag[t.id].fav;
    }
  });
}
async function setHidden(targets, val) {
  await saveStore(st => { for (const t of targets) { st.playlists[t.id] = { ...(st.playlists[t.id] ?? {}), hidePlayers: val }; if (!val) delete st.playlists[t.id].hidePlayers; } });
  ui.notifications.info(`${targets.length} playlist${targets.length > 1 ? 's' : ''} ${val ? 'cachée(s)' : 'visible(s)'} dans le lecteur des joueurs.`);
}
function dialogEl(a) { return a instanceof HTMLElement ? a : (a?.element ?? elOf(a)); }

/* ---------- habillage : fenêtre ---------- */
async function openDecor(targets) {
  if (!targets.length) return;
  _dc = new Map();
  const t0 = targets[0]; const isF = t0.k === 'folder';
  const doc = isF ? game.folders.get(t0.id) : game.playlists.get(t0.id); if (!doc) return;
  const base = isF ? folderDecor(doc, false) : playlistDecor(doc, false);
  const own = (isF ? store().folders[t0.id] : plRec(t0.id).decor) ?? {};
  const cur = { ...base }; applyOwn(cur, own); if (!cur.bgIcon) cur.bgIcon = cur.icon;
  const title = targets.length > 1 ? `${targets.length} éléments` : clean(doc.name);
  const content = `<div class="sbm-panel sbm-decor">
    <div class="sbm-prev-wrap"><div class="sbm-card ${isF ? 'sbm-fprev' : 'sbm-pprev'} sbm-prev"><span class="sbm-bg"></span><span class="sbm-wm"></span><span class="sbm-ic"></span><span class="sbm-pn"><b>${esc(title)}</b><small>${isF ? 'Dossier' : 'Playlist'}</small></span></div></div>
    <fieldset><legend>Image</legend>
      <div class="sbm-frow"><input type="text" name="img" value="${esc(own.img && own.img !== 'none' ? own.img : '')}" placeholder="${esc(hasImg(base) ? 'Héritée : ' + base.img.split('/').pop() : 'Aucune (héritée du dossier si définie)')}"><a class="sbm-btn" data-pick="img"><i class="fa-solid fa-folder-open"></i></a></div>
      <label class="sbm-cb"><input type="checkbox" name="noimg" ${own.img === 'none' ? 'checked' : ''}> Aucune image (ne pas hériter)</label>
      <div class="sbm-grid3"><label>Opacité <b data-out="op"></b><input type="range" name="op" min="30" max="60" step="1" value="${Math.min(60, Math.max(30, cur.op))}"></label>
      <label>Cadrage X <b data-out="x"></b><input type="range" name="x" min="0" max="100" value="${cur.x}"></label>
      <label>Cadrage Y <b data-out="y"></b><input type="range" name="y" min="0" max="100" value="${cur.y}"></label></div>
    </fieldset>
    <fieldset><legend>Icônes</legend>
      <div class="sbm-grid2"><label>Icône à gauche<input type="text" name="icon" value="${esc(own.icon ?? '')}" placeholder="auto : ${esc(base.icon)}"></label>
      <label>Icône de fond<input type="text" name="bgIcon" value="${esc(own.bgIcon ?? '')}" placeholder="auto : ${esc(base.bgIcon || base.icon)}"></label></div>
      <div class="sbm-target">Clic dans la grille → <label><input type="radio" name="tgt" value="icon" checked> icône à gauche</label><label><input type="radio" name="tgt" value="bgIcon"> icône de fond</label></div>
      <div class="sbm-icons">${ICON_PICK.map(i => `<a data-ic="${i}" data-tooltip="${i.slice(3)}"><i class="fa-solid ${i}"></i></a>`).join('')}</div>
    </fieldset>
    ${targets.length > 1 ? `<p class="sbm-note">Appliqué à ${targets.length} éléments.</p>` : ''}</div>`;
  let el;
  const read = () => {
    const f = n => el.querySelector(`[name="${n}"]`);
    const o = {};
    if (f('noimg').checked) o.img = 'none'; else if (f('img').value.trim()) o.img = f('img').value.trim();
    for (const k of ['op', 'x', 'y']) { const v = Number(f(k).value); if (v !== base[k]) o[k] = v; }
    if (f('icon').value.trim()) o.icon = f('icon').value.trim();
    if (f('bgIcon').value.trim()) o.bgIcon = f('bgIcon').value.trim();
    return o;
  };
  const preview = () => {
    const o = read(); const d = { ...base }; applyOwn(d, o); if (!d.bgIcon) d.bgIcon = d.icon;
    const pv = el.querySelector('.sbm-prev'); setVars(pv, d);
    pv.querySelector('.sbm-bg').style.display = hasImg(d) ? '' : 'none';
    pv.querySelector('.sbm-wm').className = `sbm-wm ${iconCls(d.bgIcon)}`;
    pv.querySelector('.sbm-ic').className = `sbm-ic ${iconCls(d.icon)}`;
    for (const k of ['op', 'x', 'y']) el.querySelector(`[data-out="${k}"]`).textContent = el.querySelector(`[name="${k}"]`).value + '%';
  };
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title: `Habillage · ${title}`, icon: 'fa-solid fa-palette' }, classes: ['sbm-dialog'], position: { width: 470 },
    content, rejectClose: false,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: () => ({ own: read() }) },
      { action: 'reset', label: 'Réinitialiser', icon: 'fa-solid fa-rotate-left' },
      { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (event, dlg) => {
      el = dialogEl(dlg)?.querySelector?.('.sbm-decor') ?? dialogEl(event?.target ?? dlg);
      el.addEventListener('input', preview); el.addEventListener('change', preview);
      el.querySelector('[data-pick="img"]').addEventListener('click', ev => {
        ev.preventDefault(); const inp = el.querySelector('[name="img"]');
        const FP = foundry.applications.apps.FilePicker.implementation;
        new FP({ type: 'image', current: inp.value, callback: path => { inp.value = path; el.querySelector('[name="noimg"]').checked = false; preview(); } }).render(true);
      });
      el.querySelector('.sbm-icons').addEventListener('click', ev => {
        const a = ev.target.closest('[data-ic]'); if (!a) return; ev.preventDefault();
        const tgt = el.querySelector('[name="tgt"]:checked').value; el.querySelector(`[name="${tgt}"]`).value = a.dataset.ic; preview();
      });
      preview();
    }
  });
  if (!res || res === 'cancel') return;
  await saveStore(st => {
    for (const t of targets) {
      // Conserver les anciens champs invisibles, y compris lors de la réinitialisation.
      const own = { ...(t.k === 'folder' ? st.folders[t.id] : st.playlists[t.id]?.decor) };
      for (const k of DECOR_FIELDS) delete own[k];
      if (res !== 'reset') Object.assign(own, res.own);
      if (t.k === 'folder') { if (own && Object.keys(own).length) st.folders[t.id] = own; else delete st.folders[t.id]; }
      else { st.playlists[t.id] = { ...(st.playlists[t.id] ?? {}) }; if (own && Object.keys(own).length) st.playlists[t.id].decor = own; else delete st.playlists[t.id].decor; }
    }
  });
}

/* ---------- étiquettes : fenêtre ---------- */
async function openTags(targets) {
  if (!targets.length) return;
  const ownOf = t => (t.k === 'playlist' ? plRec(t.id).tags : sRec(t.id).tags) ?? [];
  const reg = foundry.utils.deepClone(store().tags);
  const state = new Map();
  for (const n of Object.keys(reg)) { const c = targets.filter(t => ownOf(t).includes(n)).length; state.set(n, c === 0 ? 'none' : c === targets.length ? 'all' : 'some'); }
  let inherited = '';
  if (targets.length === 1) {
    const t = targets[0]; const p = t.k === 'playlist' ? game.playlists.get(t.id) : game.playlists.get(t.id.split('.')[0]);
    if (p) { const inh = [...implicitTags(p), ...(t.k === 'sound' ? (plRec(p.id).tags ?? []).map(n => ({ g: tagInfo(n).group, n })) : [])]; if (inh.length) inherited = inh.map(x => `${x.g} : ${x.n}`).join(' · '); }
  }
  const label = targets.length === 1 ? (() => { const t = targets[0]; if (t.k === 'playlist') return clean(game.playlists.get(t.id)?.name); const [pid, sid] = t.id.split('.'); return clean(game.playlists.get(pid)?.sounds.get(sid)?.name); })() : `${targets.length} éléments`;
  let el;
  const draw = () => {
    const box = el.querySelector('.sbm-tagbox'); const by = new Map(GROUPS.map(g => [g, []]));
    for (const [n, i] of Object.entries(reg)) (by.get(i.group) ?? by.get('Autre')).push(n);
    box.innerHTML = [...by.entries()].filter(([, a]) => a.length).map(([g, a]) => `<div class="sbm-tg"><h4>${g}</h4><div class="sbm-chips">${a.sort((x, y) => x.localeCompare(y, 'fr')).map(n => `<a class="sbm-chip st-${state.get(n) ?? 'none'}" data-tag="${esc(n)}" style="--c:${esc(reg[n].color)}">${state.get(n) === 'some' ? '<i class="fa-solid fa-minus"></i>' : state.get(n) === 'all' ? '<i class="fa-solid fa-check"></i>' : ''}${esc(n)}</a>`).join('')}</div></div>`).join('');
  };
  const content = `<div class="sbm-panel sbm-tags">
    ${inherited ? `<p class="sbm-note"><i class="fa-solid fa-link"></i> Hérité automatiquement : ${esc(inherited)}</p>` : ''}
    <div class="sbm-tagbox"></div>
    <fieldset><legend>Nouvelle étiquette</legend><div class="sbm-frow"><input type="text" name="nn" placeholder="ex. Fantasy, Neige, Boss…"><select name="ng">${GROUPS.map(g => `<option>${g}</option>`).join('')}</select><input type="color" name="nc" value="#8d99ae"><a class="sbm-btn" data-add><i class="fa-solid fa-plus"></i></a></div></fieldset>
    <p class="sbm-note">Clic : ajouter / retirer. <i class="fa-solid fa-minus"></i> = présente sur une partie de la sélection seulement (inchangée si tu n'y touches pas).</p></div>`;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title: `Étiquettes · ${label}`, icon: 'fa-solid fa-tags' }, classes: ['sbm-dialog'], position: { width: 440 },
    content, rejectClose: false,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: () => 'save' },
      { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (event, dlg) => {
      el = dialogEl(dlg)?.querySelector?.('.sbm-tags') ?? dialogEl(event?.target ?? dlg);
      draw();
      el.addEventListener('click', ev => {
        const c = ev.target.closest('[data-tag]');
        if (c) { ev.preventDefault(); const n = c.dataset.tag; state.set(n, state.get(n) === 'all' ? 'none' : 'all'); draw(); return; }
        if (ev.target.closest('[data-add]')) { ev.preventDefault(); add(); }
      });
      const add = () => {
        const n = el.querySelector('[name="nn"]').value.trim(); if (!n) return;
        if (!reg[n]) reg[n] = { group: el.querySelector('[name="ng"]').value, color: el.querySelector('[name="nc"]').value };
        state.set(n, 'all'); el.querySelector('[name="nn"]').value = ''; draw();
      };
      el.querySelector('[name="nn"]').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); add(); } });
    }
  });
  if (res !== 'save') return;
  await saveStore(st => {
    st.tags = { ...st.tags, ...reg };
    for (const t of targets) {
      const bag = t.k === 'playlist' ? st.playlists : st.sounds; const rec = { ...(bag[t.id] ?? {}) }; const set = new Set(rec.tags ?? []);
      for (const [n, s] of state) { if (s === 'all') set.add(n); else if (s === 'none') set.delete(n); }
      rec.tags = [...set]; if (!rec.tags.length) delete rec.tags; bag[t.id] = rec;
    }
  });
}

/* ---------- réglages ---------- */
async function openConfig() {
  const tops = game.folders.filter(f => f.type === 'Playlist' && !f.folder).sort((a, b) => a.sort - b.sort);
  const map = game.settings.get(ID, 'playerFolders') || {};
  const visTop = f => { const k = f ? f.id : '_root'; return k in map ? !!map[k] : !(f && /sfx|ambient|ambiance/.test(norm(f.name))); };
  const hiddenN = Object.values(store().playlists).filter(r => r.hidePlayers).length;
  const reg = store().tags;
  const content = `<div class="sbm-panel sbm-config">
    <fieldset><legend>Lecteur des joueurs</legend>
      <label class="sbm-cb"><input type="checkbox" name="playerWidget" ${game.settings.get(ID, 'playerWidget') ? 'checked' : ''}> Afficher le lecteur « En écoute » chez les joueurs</label>
      <label class="sbm-cb"><input type="checkbox" name="maskTitles" ${game.settings.get(ID, 'playerTitles') === 'mask' ? 'checked' : ''}> Masquer le titre des pistes (seule la playlist s'affiche)</label>
      <p class="sbm-note">Dossiers dont la lecture apparaît chez les joueurs :</p>
      <div class="sbm-chips sbm-vis">${tops.map(f => `<label class="sbm-chip ${visTop(f) ? 'on' : ''}" style="--c:${esc(colorOf(f) || '#8d99ae')}"><input type="checkbox" name="vis-${f.id}" ${visTop(f) ? 'checked' : ''}>${esc(clean(f.name))}</label>`).join('')}<label class="sbm-chip ${visTop(null) ? 'on' : ''}" style="--c:#8d99ae"><input type="checkbox" name="vis-_root" ${visTop(null) ? 'checked' : ''}>Sans dossier</label></div>
      ${hiddenN ? `<p class="sbm-note">${hiddenN} playlist(s) cachée(s) individuellement. <label class="sbm-cb"><input type="checkbox" name="unhide"> Toutes les réafficher</label></p>` : ''}
    </fieldset>
    <fieldset><legend>Réglages par défaut des musiques</legend><p class="sbm-note">Volume, boucle, fondu, mode de lecture et tri : un réglage global, puis par dossier, sous-dossier et playlist (clic droit › « Réglages par défaut… »).</p><button type="button" class="sbm-dvbtn" data-sbm="defs"><i class="fa-solid fa-sliders"></i> Réglage global…</button><label class="sbm-frow">Durée minimale du bouton Fondu (secondes)<input type="number" name="fadeDefault" min="0.5" step="0.1" value="${game.settings.get(ID, 'fadeDefault')}"></label></fieldset>
    <fieldset><legend>Étiquettes</legend><div class="sbm-treg">${Object.entries(reg).sort((a, b) => GROUPS.indexOf(a[1].group) - GROUPS.indexOf(b[1].group) || a[0].localeCompare(b[0], 'fr')).map(([n, i], k) => `<div class="sbm-frow" data-old="${esc(n)}"><input type="text" name="tn-${k}" value="${esc(n)}"><select name="tg-${k}">${GROUPS.map(g => `<option ${g === i.group ? 'selected' : ''}>${g}</option>`).join('')}</select><input type="color" name="tc-${k}" value="${hexOf(i.color)}"><label class="sbm-del" data-tooltip="Supprimer partout"><input type="checkbox" name="td-${k}"><i class="fa-solid fa-trash"></i></label></div>`).join('')}</div></fieldset>
    <fieldset><legend>Pour ton compte</legend>
      <label class="sbm-cb"><input type="checkbox" name="tools" ${game.settings.get(ID, 'tools') ? 'checked' : ''}> Barre d'outils en haut de l'onglet (recherche, Favoris, Étiquettes, tri, sélection)</label>
      <label class="sbm-cb"><input type="checkbox" name="favFirst" ${game.settings.get(ID, 'favFirst') ? 'checked' : ''}> Favoris en tête de leur dossier / playlist</label>
      <label class="sbm-cb"><input type="checkbox" name="stripEmoji" ${game.settings.get(ID, 'stripEmoji') ? 'checked' : ''}> Masquer les émojis des noms (affichage seulement)</label>
    </fieldset></div>`;
  let el;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title: 'Sidebar Manhwa · Playlists', icon: 'fa-solid fa-sliders' }, classes: ['sbm-dialog'], position: { width: 480 },
    content, rejectClose: false,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: () => 'save' }, { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (event, dlg) => {
      el = dialogEl(dlg)?.querySelector?.('.sbm-config') ?? dialogEl(event?.target ?? dlg);
      el.querySelector('[data-sbm="defs"]')?.addEventListener('click', () => openDefaults('g'));
      el.querySelectorAll('.sbm-vis input').forEach(i => i.addEventListener('change', () => i.closest('.sbm-chip').classList.toggle('on', i.checked)));
    }
  });
  if (res !== 'save') return;
  const v = n => el.querySelector(`[name="${n}"]`);
  const pf = {}; for (const f of tops) pf[f.id] = v(`vis-${f.id}`).checked; pf._root = v('vis-_root').checked;
  const setIfChanged = async (key, value) => {
    if (game.settings.get(ID, key) !== value) await game.settings.set(ID, key, value);
  };
  if (Object.keys(pf).some(k => pf[k] !== visTop(k === '_root' ? null : game.folders.get(k)))) {
    await game.settings.set(ID, 'playerFolders', { ...map, ...pf });
  }
  await setIfChanged('playerWidget', v('playerWidget').checked);
  await setIfChanged('playerTitles', v('maskTitles').checked ? 'mask' : 'show');
  await setIfChanged('favFirst', v('favFirst').checked);
  await setIfChanged('tools', v('tools').checked);
  await setIfChanged('stripEmoji', v('stripEmoji').checked);
  const duration = v('fadeDefault').valueAsNumber;
  if (Number.isFinite(duration) && duration >= 0.5) await setIfChanged('fadeDefault', duration);
  const rows = [...el.querySelectorAll('.sbm-treg [data-old]')].map((r, k) => ({ old: r.dataset.old, name: v(`tn-${k}`).value.trim(), group: v(`tg-${k}`).value, color: v(`tc-${k}`).value, del: v(`td-${k}`).checked }));
  const editTags = rows.some(r => r.del || r.name !== r.old || r.group !== reg[r.old].group || r.color !== hexOf(reg[r.old].color).toLowerCase());
  if (!editTags && !v('unhide')?.checked) return;
  await saveStore(st => {
    if (v('unhide')?.checked) for (const r of Object.values(st.playlists)) delete r.hidePlayers;
    if (!editTags) return;
    const ren = new Map(); const del = new Set(); const tags = {};
    for (const r of rows) { if (r.del || !r.name) { del.add(r.old); continue; } tags[r.name] = { group: r.group, color: r.color }; if (r.name !== r.old) ren.set(r.old, r.name); }
    st.tags = tags;
    const fix = rec => { if (!rec?.tags) return; rec.tags = [...new Set(rec.tags.filter(n => !del.has(n)).map(n => ren.get(n) ?? n))]; if (!rec.tags.length) delete rec.tags; };
    Object.values(st.playlists).forEach(fix); Object.values(st.sounds).forEach(fix);
    for (const k of [...F.tags]) { const [g, ...r] = k.split('|'); const n = r.join('|'); if (del.has(n)) F.tags.delete(k); else if (ren.has(n)) { F.tags.delete(k); F.tags.add(`${tags[ren.get(n)].group}|${ren.get(n)}`); } }
  });
}

/* ---------- fondu (manuel) ----------
 * Depuis la 1.5.0 le module ne fait plus aucun fondu lui-même : ni allongement de PlaylistSound#fadeDuration,
 * ni fondu de boucle, ni écriture automatique à la création. Foundry gère seul ses fondus via le champ natif « fondu ».
 * Reste le bouton « Fondu » de la sélection, qui écrit ou efface ce champ natif sur les musiques choisies. */
async function toggleFadeOn(targets) {
  const selected = new Set();
  for (const t of targets) {
    if (t.k === 'playlist') { const p = game.playlists.get(t.id); if (p) for (const s of p.sounds) selected.add(s); }
    else { const [pid, sid] = t.id.split('.'); const snd = game.playlists.get(pid)?.sounds.get(sid); if (snd) selected.add(snd); }
  }
  const sounds = [...selected];
  if (!sounds.length) return;
  const ms = Math.max(500, Math.round(Number(game.settings.get(ID, 'fadeDefault')) * 1000) || 2000);
  const on = !sounds.every(x => Number(x.fade) > 0);
  const byPl = new Map();
  for (const x of sounds) {
    const upd = { _id: x.id, fade: on ? Math.max(ms, Number(x.fade) || 0) : 0, [`flags.${ID}.-=fade`]: null };
    if (!byPl.has(x.parent)) byPl.set(x.parent, []); byPl.get(x.parent).push(upd);
  }
  for (const [p, ups] of byPl) await p.updateEmbeddedDocuments('PlaylistSound', ups);
  ui.notifications.info(`Fondu Foundry ${on ? `réglé à ${ms / 1000} s` : 'retiré'} sur ${sounds.length} musique${sounds.length > 1 ? 's' : ''}.`);
}

/* ---------- lecteur « En écoute » ---------- */
const NP = {
  el: null, timer: null, keys: '', lsPos: `${ID}.np-pos`, lsCol: `${ID}.np-col`, lsHist: `${ID}.np-hist`, showHist: false,
  enabled() { return !game.user.isGM && game.settings.get(ID, 'playerWidget'); },
  rebuild() {
    this.el?.remove(); this.el = null; clearInterval(this.timer); this.timer = null;
    cancelAnimationFrame(this.frame); this.frame = null; this.init();
  },
  schedule() {
    if (!this.el || this.frame != null) return;
    this.frame = requestAnimationFrame(() => { this.frame = null; this.render(); });
  },
  init() {
    if (!this.enabled() || this.el) return;
    this.el = mk('<section id="sbm-np" class="sbm-np"></section>'); document.body.append(this.el);
    let pos = null; try { pos = JSON.parse(localStorage.getItem(this.lsPos)); } catch (e) { /* rien */ }
    this.place(pos ?? { x: 16, y: Math.max(60, window.innerHeight - 420) });
    this.el.addEventListener('pointerdown', ev => this.drag(ev));
    this.el.addEventListener('click', ev => this.click(ev));
    this.el.addEventListener('input', ev => { if (ev.target.name === 'vol') game.settings.set('core', 'globalPlaylistVolume', Number(ev.target.value)); });
    this.render();
  },
  place(p) { const w = this.el.offsetWidth || 290, h = this.el.offsetHeight || 80; this.el.style.left = `${Math.min(Math.max(0, p.x), window.innerWidth - w)}px`; this.el.style.top = `${Math.min(Math.max(0, p.y), window.innerHeight - Math.min(h, 120))}px`; },
  drag(ev) {
    if (!ev.target.closest('.sbm-nph') || ev.target.closest('a,button,input')) return;
    ev.preventDefault(); const r = this.el.getBoundingClientRect(); const dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    const mv = e => this.place({ x: e.clientX - dx, y: e.clientY - dy });
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); localStorage.setItem(this.lsPos, JSON.stringify({ x: parseInt(this.el.style.left), y: parseInt(this.el.style.top) })); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  },
  tracks() {
    const out = [];
    for (const p of game.playlists.playing) { if (!p.playing || !visibleToPlayers(p)) continue; for (const s of p.sounds) if (s.playing) out.push({ p, s }); }
    return out;
  },
  hist() { try { return JSON.parse(localStorage.getItem(this.lsHist)) || []; } catch (e) { return []; } },
  record(tr) {
    const h = this.hist().filter(x => !tr.some(t => x.key === skey(t.p, t.s)));
    for (const t of tr) h.unshift({ key: skey(t.p, t.s), at: Date.now() });
    localStorage.setItem(this.lsHist, JSON.stringify(h.slice(0, 12)));
  },
  click(ev) {
    const a = ev.target.closest('[data-np]'); if (!a) return; ev.preventDefault();
    const k = a.dataset.np;
    if (k === 'col') { localStorage.setItem(this.lsCol, localStorage.getItem(this.lsCol) === '1' ? '0' : '1'); this.render(); }
    if (k === 'hist') { this.showHist = !this.showHist; this.render(); }
  },
  title(p, s) { return game.settings.get(ID, 'playerTitles') === 'mask' ? clean(p.name) : clean(s.name); },
  render() { if (this.el) inPass(() => this._render()); },
  _render() {
    const tr = this.tracks(); const keys = tr.map(t => skey(t.p, t.s)).join(',');
    if (keys !== this.keys) { const prev = new Set(this.keys.split(',')); const fresh = tr.filter(t => !prev.has(skey(t.p, t.s))); if (fresh.length) this.record(fresh); this.keys = keys; }
    const col = localStorage.getItem(this.lsCol) === '1';
    this.el.classList.toggle('col', col); this.el.classList.toggle('idle', !tr.length);
    const head = `<header class="sbm-nph">${tr.length ? EQ : '<i class="fa-solid fa-volume-xmark"></i>'}<b>${tr.length ? 'En écoute' : 'Silence'}</b>${col && tr.length ? `<span class="sbm-npmini">${esc(this.title(tr[0].p, tr[0].s))}${tr.length > 1 ? ` +${tr.length - 1}` : ''}</span>` : ''}
      <a data-np="hist" class="${this.showHist ? 'on' : ''}" data-tooltip="Historique"><i class="fa-solid fa-clock-rotate-left"></i></a><a data-np="col" data-tooltip="${col ? 'Déplier' : 'Replier'}"><i class="fa-solid fa-${col ? 'up-right-and-down-left-from-center' : 'down-left-and-up-right-to-center'}"></i></a></header>`;
    if (col || !tr.length) { clearInterval(this.timer); this.timer = null; }
    if (col) { this.el.innerHTML = head; return; }
    if (tr.length && !this.timer) this.timer = setInterval(() => this.tick(), 1000);
    const cards = tr.map(({ p, s }) => {
      const d = playlistDecor(p); const key = skey(p, s);
      return `<div class="sbm-card sbm-trk" data-key="${key}" style="${varsAttr(d)}"${hasImg(d) ? lzAttr('--sbm-img', String(d.img)) : ''}>${layersHTML(d)}
        <div class="sbm-cover"><i class="${esc(iconCls(d.icon))}"></i></div>
        <div class="sbm-tm"><b title="${esc(this.title(p, s))}">${esc(this.title(p, s))}</b><small>${esc(clean(p.name))}</small>
        <div class="sbm-prog"><i></i></div><small class="sbm-time"></small></div></div>`;
    }).join('');
    let hist = '';
    if (this.showHist) {
      const rows = this.hist().map(h => { const [pid, sid] = h.key.split('.'); const p = game.playlists.get(pid); const s = p?.sounds.get(sid); return p && s && visibleToPlayers(p) ? { p, s, key: h.key } : null; }).filter(Boolean);
      hist = `<div class="sbm-hist"><h5>Déjà entendu</h5>${rows.length ? rows.map(r => `<div class="sbm-hrow" data-key="${r.key}"><i class="${esc(iconCls(playlistDecor(r.p).icon))}"></i><span><b>${esc(this.title(r.p, r.s))}</b><small>${esc(clean(r.p.name))}</small></span></div>`).join('') : '<p>Rien encore.</p>'}</div>`;
    }
    const vol = game.settings.get('core', 'globalPlaylistVolume');
    this.el.innerHTML = head + `<div class="sbm-npbody">${cards || '<p class="sbm-npempty">Aucune musique en ce moment.</p>'}</div>${hist}
      <footer class="sbm-npf"><i class="fa-solid fa-volume-${vol > 0 ? 'high' : 'xmark'}"></i><input type="range" name="vol" min="0" max="1" step="0.01" value="${vol}" data-tooltip="Volume de la musique (pour toi)"></footer>`;
    lazyScan(this.el);
    this.tick(tr);
  },
  tick(tr = this.tracks()) {
    if (!this.el) return;
    if (tr.map(t => skey(t.p, t.s)).join(',') !== this.keys) return this.schedule();
    for (const { p, s } of tr) {
      const card = this.el.querySelector(`.sbm-trk[data-key="${skey(p, s)}"]`); if (!card) continue;
      const cur = s.sound?.currentTime ?? 0; const dur = s.sound?.duration ?? 0;
      card.querySelector('.sbm-prog i').style.width = dur ? `${Math.min(100, (cur / dur) * 100)}%` : '0%';
      card.querySelector('.sbm-time').textContent = dur ? `${fmtT(cur)} / ${fmtT(dur)}` : '';
    }
  }
};

/* ---------- branchements ---------- */
Hooks.once('init', () => {
  const reg = (k, o) => game.settings.register(ID, k, o);
  const onStore = () => { _store = null; refreshAll(); };
  reg('store', { scope: 'world', config: false, type: Object, default: {}, onChange: onStore });
  reg('defs', { scope: 'world', config: false, type: Object, default: {}, onChange: () => refreshAll() });   /* 1.31 : réglages par défaut en cascade (defaults.js) */
  reg('playerFolders', { scope: 'world', config: false, type: Object, default: {}, onChange: () => NP.schedule() });
  reg('playerWidget', { name: 'Lecteur « En écoute » pour les joueurs', hint: 'Fenêtre déplaçable : piste en cours, image de la playlist, progression, volume et historique.', scope: 'world', config: true, type: Boolean, default: false, onChange: () => NP.rebuild() });
  reg('playerTitles', { scope: 'world', config: false, type: String, default: 'show', onChange: () => NP.schedule() });
  reg('enabled', { name: 'Habillage de l\'onglet Playlists', hint: 'Cartes, étiquettes, favoris et vues. Décocher rend l\'onglet d\'origine.', scope: 'user', config: true, type: Boolean, default: true, onChange: () => ui.playlists?.render() });
  reg('tools', { name: 'Playlists : barre d\'outils en haut de l\'onglet', hint: 'Recherche, Favoris, Étiquettes, tri, sélection multiple. Désactivée par défaut.', scope: 'user', config: true, type: Boolean, default: false, onChange: enabled => {
    if (!enabled) { F.text = ''; F.mode = ''; F.tags.clear(); F.drawer = false; F.favTop = ''; selectMode = false; SEL.clear(); anchor = null; }
    refreshAll();
  } });
  game.settings.registerMenu(ID, 'plConfig', { name: 'Playlists : réglages', label: 'Réglages des playlists…', hint: 'Lecteur des joueurs, titres, historique, emoji, fondu, barre d\'outils.', icon: 'fa-solid fa-music', restricted: true, type: class extends foundry.applications.api.ApplicationV2 { static DEFAULT_OPTIONS = { id: 'sbm-menu-shim' }; async render() { await openConfig(); return this; } async _renderHTML() { return ''; } _replaceHTML() {} } });
  reg('stripEmoji', { scope: 'user', config: false, type: Boolean, default: false, onChange: () => { KEEP_DC = null; viewRevision++; ui.playlists?.render(); NP.schedule(); } });
  reg('sortMode', { scope: 'user', config: false, type: String, default: 'core', onChange: reorderAll });
  reg('favFirst', { scope: 'user', config: false, type: Boolean, default: true, onChange: reorderAll });
  reg('fadeDefault', { scope: 'world', config: false, type: Number, default: 2 });   /* durée posée par le bouton « Fondu » (champ natif) */
  /* 1.5.0 : plus aucun fondu automatique — Foundry gère seul les fondus (champ « fondu » natif des musiques). */
});
Hooks.once('ready', () => {
  NP.init();
  if (ui.playlists?.rendered) enhance(ui.playlists, ui.playlists.element);
});
Hooks.on('preRenderPlaylistDirectory', app => { try { const r = app.element; if (r instanceof HTMLElement) { saveScroll(r); scrollSt(r).hold = Date.now(); } } catch (e) { console.error(`${ID} |`, e); } });
Hooks.on('renderPlaylistDirectory', (app, html, context, options) => { try { enhance(app, elOf(html) ?? app.element, options, true); } catch (e) { console.error(`${ID} |`, e); } });
/* habillage en cache : vidé seulement quand un nom, un dossier, une couleur ou un tri change (pas à chaque lecture) */
const DECOR_KEYS = ['name', 'folder', 'color', 'sorting'];
Hooks.on('updateFolder', (f, ch) => { if (f.type === 'Playlist' && DECOR_KEYS.some(k => k in (ch ?? {}))) { _dc = new Map(); viewRevision++; NP.schedule(); } });
for (const h of ['createFolder', 'deleteFolder']) Hooks.on(h, f => { if (f.type === 'Playlist') { _dc = new Map(); viewRevision++; NP.schedule(); } });
/* 1.35.3 : l'habillage d'UNE playlist a changé (nom, drapeaux…) : elle seule sera refaite, les autres restent en place */
Hooks.on('updatePlaylist', (p, ch) => { if (!DECOR_KEYS.some(k => k in (ch ?? {}))) return; viewRevision++; const same = KEEP_DC === _dc; _dc = new Map(); if (same) KEEP_DC = _dc;
  for (const app of dirApps()) for (const li of app.element?.querySelectorAll?.(`li.playlist[data-entry-id="${p.id}"]`) ?? []) li._sbmSig = null; });
/* 1.24 — cocher / décocher la boucle ne redessine plus tout l'onglet Playlists (c'était ~170 ms à chaque clic) :
 * Foundry redessine l'onglet juste après ce hook ; on saute ce rendu-là et on met seulement la ligne de la piste à jour. */
let LOOP_ONLY = false;
/* 1.31 : « Appliquer à tout le contenu » met à jour des dizaines de playlists : un seul rendu à la fin */
let HOLD = 0;
initDefaults({ hold: async fn => { HOLD++; try { return await fn(); } finally { HOLD--; if (!HOLD) ui.playlists?.render(); } } });
function patchLoop(s) {
  const on = !!s.repeat;
  for (const app of dirApps()) { const r = app.element; if (!r) continue;
    for (const li of r.querySelectorAll(`li.sound[data-sound-id="${s.id}"]`)) { li.classList.toggle('sbm-loop', on); li.querySelector('[data-action="soundRepeat"]')?.classList.toggle('inactive', !on); }
    for (const b of r.querySelectorAll(`.sbm-srow[data-sid="${s.id}"] .sbm-rep`)) { b.classList.toggle('on', on); b.dataset.tooltip = on ? 'En boucle (cliquer pour arrêter la boucle)' : 'Lecture unique (cliquer pour boucler)'; }
  }
}
Hooks.once('setup', () => {
  const PD = foundry.applications.sidebar?.tabs?.PlaylistDirectory; if (!PD) return; const orig = PD.prototype.render;
  PD.prototype.render = function (...a) { if ((LOOP_ONLY || HOLD) && this.rendered) return Promise.resolve(this);
    try { const o = a[0] && typeof a[0] === 'object' ? a[0] : a[1]; if (this.rendered && !HOLD && lightPlaylistRender(o)) return Promise.resolve(this); } catch (e) { console.debug(ID, e); }
    return orig.apply(this, a); };
  const origRH = PD.prototype._replaceHTML;
  if (typeof origRH === 'function') PD.prototype._replaceHTML = function (result, content, options) { try { reuseUnchanged(result, content); } catch (e) { console.debug(ID, e); } return origRH.call(this, result, content, options); };
});
/* 1.35.3 : petits changements sans tout redessiner. Régler le volume d'une piste, sa boucle, son fondu, ou changer le mode de lecture
 * d'une playlist reconstruisait toute la liste (plusieurs milliers d'éléments, près d'une demi-seconde). On saute ce rendu et on ne
 * touche qu'à l'élément concerné. Tout autre changement (lecture, nom, dossier, ordre…) redessine comme avant. */
const SOUND_LIGHT = new Set(['repeat', 'volume', 'fade', '_stats']);
const PLAYLIST_LIGHT = new Set(['mode', 'seed', 'fade', '_stats']);
const MODE_DONE = new Map();   /* playlist dont le bouton de mode vient d'être mis à jour sur place → mode affiché */
const skipRender = () => { LOOP_ONLY = true; setTimeout(() => { LOOP_ONLY = false; }, 0); };
function patchVolume(s) {
  const v = foundry.audio?.AudioHelper?.volumeToInput ? foundry.audio.AudioHelper.volumeToInput(s.volume) : s.volume;
  for (const app of dirApps()) for (const inp of app.element?.querySelectorAll?.(`li.sound[data-sound-id="${s.id}"] input.sound-volume, li.sound[data-sound-id="${s.id}"] input[type="range"]`) ?? []) if (document.activeElement !== inp) inp.value = v;
}
/* bouton « mode de lecture » : son apparence est apprise sur les autres playlists déjà affichées (rien n'est supposé de Foundry) */
function modeLook(mode, exceptId) {
  for (const app of dirApps()) for (const b of app.element?.querySelectorAll?.('li.playlist [data-action="playlistMode"]') ?? []) { const id = b.closest('li.playlist')?.dataset.entryId; if (!id || id === exceptId) continue;
    if (game.playlists.get(id)?.mode === mode) return { cls: b.className, label: b.getAttribute('aria-label'), tip: b.dataset.tooltip }; }
  return null;
}
function patchMode(p) {
  const look = modeLook(p.mode, p.id); if (!look) return false; let done = false;
  for (const app of dirApps()) for (const b of app.element?.querySelectorAll?.(`li.playlist[data-entry-id="${p.id}"] [data-action="playlistMode"]`) ?? []) {
    b.className = look.cls; if (look.label != null) b.setAttribute('aria-label', look.label); if (look.tip != null) b.dataset.tooltip = look.tip; done = true; }
  return done;
}
Hooks.on('updatePlaylist', (p, ch) => {
  MODE_DONE.delete(p.id); if (!('mode' in (ch ?? {})) || p.playing) return;   /* en lecture : rendu normal (les pistes changent) */
  try { if (patchMode(p)) MODE_DONE.set(p.id, p.mode); } catch (e) { console.debug(ID, e); }
});
/* le rendu demandé par Foundry après une modification de playlist dit ce qui a changé (renderData) : s'il n'y a que du léger, déjà mis à jour sur place, on le saute */
function lightPlaylistRender(o) {
  const data = o?.renderData; if (o?.renderContext !== 'updatePlaylist' || !Array.isArray(data) || !data.length) return false;
  for (const ch of data) { const keys = Object.keys(ch ?? {}).filter(k => k !== '_id'); if (!keys.length || !keys.every(k => PLAYLIST_LIGHT.has(k))) return false;
    if ('mode' in ch && MODE_DONE.get(ch._id) !== ch.mode) return false; }
  return true;
}
Hooks.on('updatePlaylistSound', (s, ch) => {
  const keys = Object.keys(ch ?? {}).filter(k => k !== '_id');
  if (keys.length && keys.every(k => SOUND_LIGHT.has(k))) {
    skipRender(); if ('repeat' in ch) patchLoop(s); if ('volume' in ch) patchVolume(s);
    return;
  }
  if (ch.playing === true) {
    recent.set(s.parent.id, ++playIndex);
    recent.set(skey(s.parent, s), playIndex);
  }
  if ('name' in ch) viewRevision++;
  else if ('playing' in ch || 'pausedTime' in ch) queueViewPatch(s.parent.id);
  NP.schedule();
});
for (const h of ['createPlaylist', 'createPlaylistSound', 'deletePlaylistSound', 'deletePlaylist']) {
  Hooks.on(h, doc => {
    if (h === 'deletePlaylist') recent.delete(doc.id);
    if (h === 'deletePlaylistSound') recent.delete(skey(doc.parent, doc));
    viewRevision++; NP.schedule();
  });
}
Hooks.on('updatePlaylist', (p, ch) => {
  if ('playing' in ch || 'sounds' in ch || 'mode' in ch) queueViewPatch(p.id);
  if ('playing' in ch || 'sounds' in ch || 'name' in ch || 'folder' in ch) NP.schedule();
});
/* Une mise à jour de lecture ne change ni les filtres ni les résultats. */
const pendingViews = new Set();
function queueViewPatch(id) {
  if (!game.user.isGM || !(F.mode || F.text || F.tags.size)) return;
  const first = !pendingViews.size; pendingViews.add(id);
  if (!first) return;
  requestAnimationFrame(() => {
    const ids = [...pendingViews]; pendingViews.clear();
    for (const { element } of dirApps()) {
      const view = element?.querySelector(':scope > .sbm-view'); if (!view) continue;
      for (const pid of ids) {
        const p = game.playlists.get(pid); if (!p) continue;
        const h = view.querySelector(`header[data-pid="${pid}"]`); if (!h) continue;
        const b = h.querySelector('[data-act="pplay"], [data-act="pstop"]');
        if (b && (b.dataset.act === 'pstop') !== !!p.playing) {
          b.dataset.act = p.playing ? 'pstop' : 'pplay';
          b.dataset.tooltip = p.playing ? 'Arrêter la playlist' : 'Lancer la playlist';
          b.firstElementChild.className = p.playing ? 'fa-solid fa-square' : 'fa-solid fa-play';
          const path = h.querySelector('.sbm-gname small');
          if (path) path.innerHTML = (p.playing ? EQS : '') + esc(pathOf(p));
        }
        for (const row of h.parentElement.querySelectorAll('.sbm-srow')) {
          const s = p.sounds.get(row.dataset.sid); if (!s) continue;
          if (row.classList.contains('is-playing') !== !!s.playing || row.classList.contains('is-paused') !== !!(!s.playing && s.pausedTime)) {
            row.replaceWith(mk(rowHTML(p, s)));
          }
        }
      }
    }
  });
}
Hooks.on('updateSetting', st => { if (st.key === 'core.globalPlaylistVolume') { const r = NP.el?.querySelector('[name="vol"]'); if (r && document.activeElement !== r) r.value = st.value; } });
Hooks.on('getFolderContextOptions', (app, opts) => {
  if (!isPlaylistDir(app)) return;
  opts.push({ name: 'Habillage', icon: '<i class="fa-solid fa-palette"></i>', condition: () => game.user.isGM,
    callback: t => { const id = elOf(t)?.closest('[data-folder-id]')?.dataset.folderId; if (id) openDecor([{ k: 'folder', id }]); } },
  { name: 'Réglages par défaut…', icon: '<i class="fa-solid fa-sliders"></i>', condition: () => game.user.isGM,
    callback: t => { const id = elOf(t)?.closest('[data-folder-id]')?.dataset.folderId; if (id) openDefaults('f', id); } });
});
Hooks.on('getPlaylistContextOptions', (app, opts) => {
  const pid = t => elOf(t)?.closest('[data-entry-id]')?.dataset.entryId;
  opts.push(
    { name: 'Habillage', icon: '<i class="fa-solid fa-palette"></i>', condition: () => game.user.isGM, callback: t => openDecor([{ k: 'playlist', id: pid(t) }]) },
    { name: 'Réglages par défaut…', icon: '<i class="fa-solid fa-sliders"></i>', condition: () => game.user.isGM, callback: t => openDefaults('p', pid(t)) },
    { name: 'Étiquettes', icon: '<i class="fa-solid fa-tags"></i>', condition: () => game.user.isGM, callback: t => openTags([{ k: 'playlist', id: pid(t) }]) },
    { name: 'Favori (oui / non)', icon: '<i class="fa-solid fa-star"></i>', condition: () => game.user.isGM, callback: t => toggleFav([{ k: 'playlist', id: pid(t) }]) },
    { name: 'Cacher aux joueurs', icon: '<i class="fa-solid fa-eye-slash"></i>', condition: t => game.user.isGM && !plRec(pid(t)).hidePlayers, callback: t => setHidden([{ k: 'playlist', id: pid(t) }], true) },
    { name: 'Montrer aux joueurs', icon: '<i class="fa-solid fa-eye"></i>', condition: t => game.user.isGM && !!plRec(pid(t)).hidePlayers, callback: t => setHidden([{ k: 'playlist', id: pid(t) }], false) }
  );
});
Hooks.on('getPlaylistSoundContextOptions', (app, opts) => {
  const key = t => { const li = elOf(t)?.closest('[data-sound-id]'); return li ? `${li.dataset.playlistId}.${li.dataset.soundId}` : null; };
  opts.push(
    { name: 'Étiquettes', icon: '<i class="fa-solid fa-tags"></i>', condition: () => game.user.isGM, callback: t => openTags([{ k: 'sound', id: key(t) }]) },
    { name: 'Réglages par défaut…', icon: '<i class="fa-solid fa-sliders"></i>', condition: () => game.user.isGM, callback: t => { const li = elOf(t)?.closest('[data-sound-id]'); if (li) openDefaults('p', li.dataset.playlistId, li.dataset.soundId); } },
    { name: 'Favori (oui / non)', icon: '<i class="fa-solid fa-star"></i>', condition: () => game.user.isGM, callback: t => toggleFav([{ k: 'sound', id: key(t) }]) }
  );
});
globalThis.SidebarManhwa = { store, refresh: refreshAll, openConfig, defaults: DEFAULTS_API };
