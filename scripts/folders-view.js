/* Interface 1.40 — VUE « CODEX » DES DOSSIERS : Journal (dont les handouts), Acteurs, Objets, Playlists (d'après une proposition de GPT, 25/12/2026).
 * Uniquement l'affichage : aucun dossier, aucune entrée, aucun droit, aucun ordre réel n'est écrit. Trois réglages : la vue et les groupes
 * repliés (propres à chaque utilisateur), et le choix du MJ par dossier (groupe, nom court, icône, couleur).
 * Vue « current » = l'ancien affichage, sans rien de ce fichier. À charger APRÈS main.js et journal.js. */
const ID = 'sidebar-manhwa';
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const G = k => game.settings.get(ID, k);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const make = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt != null) e.textContent = txt; return e; };
const colorOf = f => f?.color?.css ?? (typeof f?.color === 'string' ? f.color : '') ?? '';

/* type de document → onglet, et réglage qui active déjà son habillage */
const TABS = { JournalEntry: { app: () => ui.journal, on: 'jEnabled' }, Actor: { app: () => ui.actors, on: 'jActors' }, Item: { app: () => ui.items, on: 'jItems' }, Playlist: { app: () => ui.playlists, on: 'enabled' } };
const VIEWS = { use: 'Codex, rangé par groupes', order: 'Codex, dans l\'ordre réel', current: 'Ancien affichage' };
const OTHERS = 'Autres dossiers';

/* clé de reconnaissance : sans accents, majuscules, numéros ni petits mots (« 05 · MAGIE ET DISCIPLINES » = « Magie et disciplines ») */
const SMALL = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'et', 'a', 'au', 'aux']);
const keyOf = s => norm(s).split(' ').filter(w => w && !SMALL.has(w) && !/^\d+$/.test(w)).join(' ');
/* Journal : les onze dossiers d'Éos, dans l'ordre de la vue par groupes */
const TABLE = [
  ['Système de jeu', 'En partie', 'Règles de jeu', 'fa-dice', '#FF997F'],
  ['Voyage et exploration', 'En partie', 'Exploration', 'fa-compass', '#66DEBE'],
  ['Académie royale Astoria', 'En partie', 'Académie d’Astoria', 'fa-graduation-cap', '#ED9BBF'],
  ['Fondements du monde', 'Univers', 'Fondements', 'fa-globe', '#82D8DD'],
  ['Histoire & chronologie', 'Univers', 'Histoire', 'fa-hourglass-half', '#F5C27B'],
  ['Géographie et territoires', 'Univers', 'Géographie', 'fa-mountain', '#80B9FF'],
  ['Magie et disciplines', 'Univers', 'Magie', 'fa-wand-magic-sparkles', '#C7A4FF'],
  ['Écosystèmes et ressources', 'Univers', 'Nature et ressources', 'fa-leaf', '#9AD987'],
  ['Civilisation et quotidien', 'Univers', 'Civilisation', 'fa-chess-rook', '#FFA888'],
  ['Direction de projet', 'Création', 'Projet', 'fa-clipboard-list', '#B1C7DE'],
  ['Direction artistique', 'Création', 'Direction artistique', 'fa-palette', '#EDD57B']
].map(([name, group, short, icon, color], rank) => ({ key: keyOf(name), full: name, group, short, icon, color, rank }));
const BASE_GROUPS = ['En partie', 'Univers', 'Création'];

/* icône proposée d'après le nom, pour les autres dossiers */
const GUESS = [[/creature|bestiaire|monstre/, 'fa-dragon'], [/joueur|groupe|equipe/, 'fa-users'], [/pnj|personnage/, 'fa-user'], [/marchand|boutique/, 'fa-store'], [/vehicule/, 'fa-ship'], [/logement|maison/, 'fa-house'],
  [/administrat/, 'fa-user-shield'], [/template|modele/, 'fa-copy'], [/planete|eos|monde/, 'fa-globe'], [/accessoire|bijou/, 'fa-ring'], [/armure/, 'fa-shirt'], [/bouclier/, 'fa-shield-halved'], [/\barme/, 'fa-khanda'],
  [/competence|sort\b|sorts\b/, 'fa-bolt'], [/consommable|potion/, 'fa-flask'], [/livre|grimoire/, 'fa-book'], [/magie|arcane/, 'fa-wand-magic-sparkles'], [/quete/, 'fa-scroll'], [/ressource|materiau/, 'fa-gem'], [/\bsac/, 'fa-box-open'],
  [/succes/, 'fa-trophy'], [/titre/, 'fa-award'], [/carte|region|terre/, 'fa-map'], [/lieu|ville/, 'fa-location-dot'], [/histoire|date|calendr/, 'fa-hourglass-half'], [/faction|race|peuple/, 'fa-flag'], [/classe/, 'fa-hat-wizard'], [/lore|encyclop/, 'fa-book-open'], [/note|carnet/, 'fa-note-sticky']];
const guess = name => { const n = norm(name); for (const [re, ic] of GUESS) if (re.test(n)) return ic; return 'fa-folder'; };
/* couleur propre au dossier, éclaircie pour rester lisible sur le fond du codex ; sans couleur, une teinte stable tirée de la liste */
const TINTS = TABLE.map(t => t.color);
const inkOf = (f, c = colorOf(f)) => { if (c) return `color-mix(in oklab, ${c} 50%, #e6ecfa)`; let n = 0; for (const ch of f.id) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return TINTS[n % TINTS.length]; };

/** ce que la vue montre pour un dossier de premier niveau : le choix du MJ d'abord, puis le tableau du Journal, sinon le nom tel quel */
function looks(folders, type) {
  const own = G('jDirMap') || {}, out = new Map(), hits = new Map();
  if (type === 'JournalEntry') for (const t of TABLE) { const h = folders.filter(f => keyOf(f.name) === t.key); if (h.length === 1) hits.set(h[0].id, t); }   /* deux dossiers du même nom : aucun n'est reconnu */
  folders.forEach((f, i) => { const t = hits.get(f.id), o = own[f.id] || {};
    out.set(f.id, { full: t?.full ?? f.name, group: o.group || t?.group || OTHERS, short: o.short || t?.short || f.name, icon: o.icon || t?.icon || '', color: o.color || t?.color || '', rank: t?.rank ?? 100 + i }); });
  return out;
}
/* total réel, sous-dossiers compris, limité à ce que CET utilisateur peut voir */
const total = f => [f, ...f.getSubfolders(true)].reduce((n, x) => n + x.contents.filter(d => d.visible).length, 0);

const LAST = {};   /* dernier dossier ouvert par onglet : le repère doré, oublié au rechargement */

export function paint(root, type) {
  const list = root?.querySelector('.directory-list'); if (!list || !TABS[type]) return;
  const view = VIEWS[G('jDirView')] ? G('jDirView') : 'use';
  list.querySelectorAll('.sbv-x').forEach(e => e.remove());   /* jamais deux fois les mêmes ajouts */
  if (view === 'current' || !G(TABS[type].on)) { root.classList.remove('sbv', 'sbv-gm', 'sbv-use', 'sbv-search'); return; }
  root.classList.add('sbv'); root.classList.toggle('sbv-gm', game.user.isGM); root.classList.toggle('sbv-use', view === 'use');
  const lis = [...list.querySelectorAll(':scope > li.folder[data-folder-id]')].filter(li => game.folders.has(li.dataset.folderId));
  const map = looks(lis.map(li => game.folders.get(li.dataset.folderId)), type);
  for (const li of lis) dress(li, game.folders.get(li.dataset.folderId), map.get(li.dataset.folderId), view, type);
  for (const li of list.querySelectorAll('ol.subdirectory li.folder[data-folder-id]')) { const f = game.folders.get(li.dataset.folderId), h = li.querySelector(':scope > header'); if (f && h) count(h, f, type); }
  if (view === 'use' && lis.some(li => map.get(li.dataset.folderId).group !== OTHERS)) group(list, lis, map, type);
  watchSearch(root);
}

function count(h, f, type) { if (type === 'Playlist') return; const nm = h.querySelector('.folder-name'); if (!nm) return; let b = nm.querySelector('.sbj-n'); if (!b) { b = make('b', 'sbj-n sbv-x'); nm.append(b); } b.textContent = total(f); }

function dress(li, f, t, view, type) {
  const h = li.querySelector(':scope > header'), nm = h?.querySelector('.folder-name'); if (!nm) return;
  let fn = nm.querySelector('.sbj-fn'); if (!fn) { fn = make('span', 'sbj-fn'); nm.textContent = ''; nm.append(fn); }
  /* Playlists : l'icône et la couleur choisies dans « Habillage » sont reprises */
  const own = h.querySelector(':scope > .sbm-ic'), ownIcon = own ? [...own.classList].filter(c => /^fa-/.test(c)).join(' ') : '', accent = type === 'Playlist' ? h.style.getPropertyValue('--sbm-accent') : '';
  /* un <span> et non un <i> : Foundry remplace le dessin de tout <i> d'un dossier fermé par une icône de dossier */
  li.classList.add('sbv-f'); li.classList.toggle('sbv-last', LAST[type] === f.id); li.style.setProperty('--ink', t.color || inkOf(f, accent || undefined));
  const ic = make('span', `sbv-x sbv-ic ${t.icon ? `fa-solid ${t.icon}` : ownIcon || `fa-solid ${guess(f.name)}`}`); ic.setAttribute('aria-hidden', 'true');
  const check = h.querySelector(':scope > .sbm-check'); check ? check.after(ic) : h.prepend(ic);
  fn.textContent = view === 'use' ? t.short : t.full;   /* casse normale pour les dossiers reconnus, même si le nom enregistré est en capitales */
  if (view === 'use' && norm(t.short) !== norm(t.full)) fn.after(make('small', 'sbv-x sbv-full', t.full));   /* visible quand le dossier est ouvert */
  count(h, f, type);
  /* clavier : Foundry ne rend pas les en-têtes de dossier atteignables avec Tab */
  const n = total(f); h.tabIndex = 0; h.setAttribute('role', 'button'); h.setAttribute('aria-label', `${t.full}, ${n} entrée${n > 1 ? 's' : ''}`);
  const open = () => h.setAttribute('aria-expanded', String(li.classList.contains('expanded'))); open();
  if (h.dataset.sbv) return; h.dataset.sbv = '1';
  h.addEventListener('keydown', ev => { if (ev.target === h && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); h.click(); } });
  h.addEventListener('click', ev => { if (ev.target.closest('button, a')) return; setTimeout(() => { open(); if (!li.classList.contains('expanded')) return; LAST[type] = f.id;
    li.parentElement?.querySelectorAll(':scope > .sbv-last').forEach(x => x.classList.remove('sbv-last')); li.classList.add('sbv-last'); }, 0); });
}

/* les <li> changent de place entre eux, dans la même liste : aucun ne change de parent, et rien n'est envoyé au serveur */
function group(list, lis, map, type) {
  const folds = G('jDirFold') || {}, of = li => map.get(li.dataset.folderId);
  const seen = [...new Set(lis.map(li => of(li).group))], names = [...(type === 'JournalEntry' ? BASE_GROUPS.filter(g => seen.includes(g)) : [])]; for (const g of seen) if (!names.includes(g) && g !== OTHERS) names.push(g); if (seen.includes(OTHERS)) names.push(OTHERS);
  /* les playlists ont leur propre tri (nom, favoris…) : on part de cet ordre-là */
  const base = new Map(lis.map((li, i) => [li, type === 'Playlist' ? Number(li.style.order) || 0 : i])), anchor = document.createComment('sbv'); list.insertBefore(anchor, lis[0] ?? null); let o = 0;
  for (const name of names) {
    const mine = lis.filter(li => of(li).group === name), rank = li => of(li).rank < 100 ? of(li).rank : 100 + base.get(li); mine.sort((a, b) => rank(a) - rank(b));
    const key = `${type}:${name}`, row = make('li', 'sbv-x sbv-g'), btn = make('button', 'sbv-gb', name); btn.type = 'button'; row.append(btn); anchor.before(row, ...mine);
    if (type === 'Playlist') for (const li of [row, ...mine]) li.style.order = String(o++);
    const show = off => { btn.setAttribute('aria-expanded', String(!off)); for (const li of mine) li.classList.toggle('sbv-off', off); }; show(!!folds[key]);
    btn.addEventListener('click', async () => { const next = { ...(G('jDirFold') || {}) }; if (next[key]) delete next[key]; else next[key] = true; show(!!next[key]); await game.settings.set(ID, 'jDirFold', next); });
    /* l'ordre affiché n'est pas l'ordre réel : on ne déplace pas ces dossiers à la souris (vue « dans l'ordre réel » pour ça). Leurs entrées se glissent toujours. */
    if (name !== OTHERS) for (const li of mine) li.draggable = false;
  }
  anchor.remove();
}

/* pendant une recherche, les groupes s'effacent et tous les résultats sont visibles ; on vide le champ, les replis reviennent */
function watchSearch(root) {
  const q = root.querySelector('.directory-header search input'); if (!q) return;
  const sync = () => root.classList.toggle('sbv-search', !!q.value.trim()); sync();
  if (!q.dataset.sbv) { q.dataset.sbv = '1'; q.addEventListener('input', sync); }
}

/* MJ : clic droit sur un dossier de premier niveau → son groupe, son nom court, son icône et sa couleur dans la vue */
const PICK = ['fa-folder', 'fa-dice', 'fa-compass', 'fa-graduation-cap', 'fa-globe', 'fa-hourglass-half', 'fa-mountain', 'fa-wand-magic-sparkles', 'fa-leaf', 'fa-chess-rook', 'fa-clipboard-list', 'fa-palette', 'fa-book', 'fa-scroll', 'fa-map', 'fa-user', 'fa-users', 'fa-dragon', 'fa-skull', 'fa-flag', 'fa-gem', 'fa-shield-halved', 'fa-khanda', 'fa-shirt', 'fa-ring', 'fa-flask', 'fa-box-open', 'fa-store', 'fa-crown', 'fa-trophy', 'fa-award', 'fa-hat-wizard', 'fa-moon', 'fa-sun', 'fa-fire', 'fa-bolt', 'fa-droplet', 'fa-ship', 'fa-house', 'fa-landmark', 'fa-music', 'fa-headphones', 'fa-key', 'fa-eye', 'fa-star'];
const typeOf = app => app?.documentName ?? app?.constructor?.documentName ?? app?.collection?.documentName;
async function openPlace(f) {
  if (!game.user.isGM || !f) return; const all = foundry.utils.deepClone(G('jDirMap') || {}), own = all[f.id];
  const tops = game.folders.filter(x => x.type === f.type && !x.folder), map = looks(tops, f.type), t = map.get(f.id);
  const groups = [...new Set([...(f.type === 'JournalEntry' ? BASE_GROUPS : []), ...[...map.values()].map(x => x.group).filter(g => g !== OTHERS), OTHERS])];
  const icon = t.icon || guess(f.name), hex = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : (/^#[0-9a-f]{6}$/i.test(colorOf(f)) ? colorOf(f) : '#b9c3d6');
  const content = `<div class="sbm-panel sbv-dlg"><p class="sbm-note">Seulement l'affichage : le dossier « ${esc(f.name)} » garde son nom, sa place et ses droits.</p>
    <div class="sbm-grid2"><label>Groupe<select name="group">${groups.map(g => `<option value="${esc(g)}" ${g === t.group ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label><label>Ou un nouveau groupe<input type="text" name="fresh" maxlength="30"></label>
    <label>Nom court<input type="text" name="short" value="${esc(t.short)}" maxlength="40"></label><label>Couleur de l'icône<input type="color" name="color" value="${esc(hex)}"></label></div>
    <div class="sbv-icons">${[...new Set([icon, ...PICK])].map(i => `<label><input type="radio" name="icon" value="${esc(i)}" ${i === icon ? 'checked' : ''}><i class="fa-solid ${esc(i)}"></i></label>`).join('')}</div></div>`;
  const res = await foundry.applications.api.DialogV2.wait({ window: { title: `Vue codex · ${f.name}`, icon: 'fa-solid fa-layer-group' }, classes: ['sbm-dialog'], position: { width: 480 }, content, rejectClose: false,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: (ev, btn) => { const e = btn.form.elements, v = { group: e.fresh.value.trim() || e.group.value, short: e.short.value.trim(), icon: e.icon.value, color: e.color.value };
        if (v.short === t.short && !own?.short) delete v.short; if (v.icon === icon && !own?.icon) delete v.icon; if (v.color.toLowerCase() === hex.toLowerCase() && !own?.color) delete v.color; return v; } },
      ...(own ? [{ action: 'reset', label: 'Réglage d\'origine', icon: 'fa-solid fa-rotate-left' }] : []), { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }] });
  if (!res || res === 'cancel') return; if (res === 'reset') delete all[f.id]; else all[f.id] = res; await game.settings.set(ID, 'jDirMap', all);
}
Hooks.on('getFolderContextOptions', (app, opts) => {
  if (!TABS[typeOf(app)] || opts.some(o => o.sbv)) return;
  const of = t => game.folders.get((t instanceof HTMLElement ? t : t?.[0])?.closest('[data-folder-id]')?.dataset.folderId);
  opts.push({ sbv: true, name: 'Groupe, nom court et icône…', icon: '<i class="fa-solid fa-layer-group"></i>', condition: t => { const f = of(t); return game.user.isGM && !!f && !f.folder && G('jDirView') !== 'current'; }, callback: t => openPlace(of(t)) });
});

/* Foundry refait la liste d'origine, puis paint() la rhabille selon le choix */
const again = () => { const mains = Object.values(TABS).map(t => t.app()).filter(Boolean); for (const a of mains) if (a.rendered) a.render(); for (const a of foundry.applications.instances?.values?.() ?? []) if (a.rendered && !mains.includes(a) && mains.some(m => m.constructor === a.constructor)) a.render(); };
Hooks.once('init', () => {
  game.settings.register(ID, 'jDirView', { name: 'Vue des dossiers (Journal, Acteurs, Objets, Playlists)', hint: 'Change seulement ta façon de voir les listes : les dossiers, leurs noms et leur ordre ne sont pas modifiés. Le MJ choisit le groupe, le nom court et l\'icône d\'un dossier par clic droit.', scope: 'user', config: true, type: String, choices: VIEWS, default: 'use', onChange: again });
  game.settings.register(ID, 'jDirFold', { scope: 'user', config: false, type: Object, default: {} });
  game.settings.register(ID, 'jDirMap', { scope: 'world', config: false, type: Object, default: {}, onChange: again });
});
const safe = (root, type) => { try { paint(root, type); } catch (e) { console.error(`${ID} | vue des dossiers`, e); } };
for (const [hook, type] of [['renderJournalDirectory', 'JournalEntry'], ['renderActorDirectory', 'Actor'], ['renderItemDirectory', 'Item']]) Hooks.on(hook, (app, html) => safe(html instanceof HTMLElement ? html : html?.[0] ?? app.element, type));
Hooks.on('sbmTree', root => safe(root, 'Playlist'));   /* appelé par main.js une fois l'onglet Playlists habillé et trié */
globalThis.SidebarManhwaFolders = { paint, looks, open: openPlace };
