/* Interface 1.31 — réglages par défaut des musiques et des playlists, en cascade :
 *   global → dossier → sous-dossier → playlist ; une musique peut être verrouillée.
 * - musiques : volume, boucle, fondu ; playlists : mode de lecture, fondu entre les pistes, tri des pistes ;
 * - le canal (Musique / Ambiance / Interface) n'est JAMAIS touché : il reste celui de Foundry ;
 * - appliqués : à la création (champs non fournis), au déplacement (option, activée par défaut),
 *   et à l'existant seulement par « Appliquer à tout le contenu » (avec aperçu et confirmation).
 * Données : réglage de monde « defs » = { g: {...}, f: {idDossier: {...}}, p: {idPlaylist: {...}}, lock: {"pid.sid": 1}, plock: {pid: 1}, move }.
 * Valeurs : vol = position du curseur 0..1 (comme le curseur de Foundry), rep = booléen, fade / pfade = secondes,
 *           mode = CONST.PLAYLIST_MODES, sort = "a" | "m". */
const ID = 'sidebar-manhwa';
const AH = () => foundry.audio.AudioHelper;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => String(s ?? '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();

const MODES = [[0, 'À la suite'], [1, 'Aléatoire'], [2, 'Toutes en même temps'], [-1, 'Manuel (chaque piste à la main)']];
const SORTS = [['a', 'Alphabétique'], ['m', 'Manuel']];
const FIELDS = {
  vol: { n: 'Volume', grp: 's', kind: 'range', d: .5, fmt: v => `${Math.round(v * 100)} %` },
  rep: { n: 'Boucle', grp: 's', kind: 'sel', opts: [[true, 'En boucle'], [false, 'Lecture unique']], d: false },
  fade: { n: 'Fondu', grp: 's', kind: 'num', d: 1, fmt: v => `${v} s` },
  mode: { n: 'Mode de lecture', grp: 'p', kind: 'sel', opts: MODES, d: 0 },
  pfade: { n: 'Fondu entre les pistes', grp: 'p', kind: 'num', d: 1, fmt: v => `${v} s` },
  sort: { n: 'Tri des pistes', grp: 'p', kind: 'sel', opts: SORTS, d: 'a' }
};
const SK = ['vol', 'rep', 'fade'], PK = ['mode', 'pfade', 'sort'];
const fmtV = (k, v) => { const F = FIELDS[k]; if (F.fmt) return F.fmt(v); return F.opts.find(o => o[0] === v)?.[1] ?? String(v); };

let hold = async fn => fn();
export function initDefaults(o = {}) { if (o.hold) hold = o.hold; }

export const defs = () => { const d = game.settings.get(ID, 'defs') || {}; return { g: d.g || {}, f: d.f || {}, p: d.p || {}, lock: d.lock || {}, plock: d.plock || {}, move: d.move !== false }; };
async function saveDefs(fn) { const d = foundry.utils.deepClone(defs()); fn(d); for (const k of ['f', 'p']) for (const [id, o] of Object.entries(d[k])) if (!o || !Object.keys(o).length) delete d[k][id]; await game.settings.set(ID, 'defs', d); }
export const hasOwn = (kind, id) => { const o = defs()[kind]?.[id]; return !!(o && Object.keys(o).length); };
export const isLocked = (pid, sid) => !!defs().lock[`${pid}.${sid}`];
export const isPLocked = pid => !!defs().plock[pid];

/** maillons de la cascade jusqu'à ce niveau (inclus), du plus général au plus précis : [{kind, id, name, d}] */
function folderChain(f) { const out = []; let x = f; while (x) { out.unshift(x); x = x.folder; } return out; }
function chain(kind, id, D = defs()) {
  const C = [{ kind: 'g', id: null, name: 'Réglage global', d: D.g }];
  if (kind === 'g') return C;
  const doc = kind === 'f' ? game.folders.get(id) : game.playlists.get(id); if (!doc) return C;
  for (const f of folderChain(kind === 'f' ? doc : doc.folder)) C.push({ kind: 'f', id: f.id, name: clean(f.name), d: D.f[f.id] || {} });
  if (kind === 'p') C.push({ kind: 'p', id: doc.id, name: clean(doc.name), d: D.p[doc.id] || {} });
  return C;
}
/** valeurs en vigueur pour un maillon de la cascade : { v: {clé: valeur}, src: {clé: nom du niveau} } */
function resolve(C) { const v = {}, src = {}; for (const n of C) for (const [k, x] of Object.entries(n.d || {})) if (x !== undefined && x !== null) { v[k] = x; src[k] = n.name; } return { v, src }; }
export const effFor = (kind, id) => resolve(chain(kind, id));

/* ───────── création : les champs que la création ne fournit pas prennent les réglages de l'endroit ───────── */
const toVol = x => Math.round(AH().inputToVolume(Number(x)) * 100) / 100;   /* Foundry arrondit le volume au centième */
const toMs = s => Math.max(0, Math.round(Number(s) * 1000));
function soundPatch(v, has = () => false) { const u = {}; if (v.vol !== undefined && !has('volume')) u.volume = toVol(v.vol); if (v.rep !== undefined && !has('repeat')) u.repeat = !!v.rep; if (v.fade !== undefined && !has('fade')) u.fade = toMs(v.fade); return u; }
function playlistPatch(v, has = () => false) { const u = {}; if (v.mode !== undefined && !has('mode')) u.mode = Number(v.mode); if (v.pfade !== undefined && !has('fade')) u.fade = toMs(v.pfade); if (v.sort !== undefined && !has('sorting')) u.sorting = v.sort; return u; }

Hooks.on('preCreatePlaylist', (doc, data, opt, uid) => { try {
  if (uid !== game.user.id) return; const D = defs(); const C = chain('g', null, D); const fid = data.folder?.id ?? data.folder;
  const f = fid && game.folders.get(fid); if (f) for (const x of folderChain(f)) C.push({ d: D.f[x.id] || {}, name: x.name });
  const u = playlistPatch(resolve(C).v, k => k in (data ?? {})); if (Object.keys(u).length) doc.updateSource(u);
} catch (e) { console.error(`${ID} | défauts`, e); } });
Hooks.on('preCreatePlaylistSound', (doc, data, opt, uid) => { try {
  if (uid !== game.user.id || !doc.parent) return; const { v } = effFor('p', doc.parent.id);
  const u = soundPatch(v, k => k in (data ?? {}) && data[k] !== null); if (Object.keys(u).length) doc.updateSource(u);
} catch (e) { console.error(`${ID} | défauts`, e); } });
/* fiche d'une musique pas encore créée (bouton « + ») : elle s'ouvre déjà réglée */
Hooks.on('renderPlaylistSoundConfig', app => { try {
  const s = app.document; if (!s || s.id || s._sbmPre || !s.parent || !game.user.isGM) return; s._sbmPre = true;
  const u = soundPatch(effFor('p', s.parent.id).v); if (Object.keys(u).length) { s.updateSource(u); app.render(); }
} catch (e) { console.error(`${ID} | défauts`, e); } });

/* ───────── appliquer à l'existant ───────── */
function playlistsUnder(kind, id) {
  if (kind === 'g') return game.playlists.contents;
  if (kind === 'p') return [game.playlists.get(id)].filter(Boolean);
  return game.playlists.contents.filter(p => { let x = p.folder; while (x) { if (x.id === id) return true; x = x.folder; } return false; });
}
const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < .005;
/** calcule sans rien écrire : [{p, pu, su: [...]}], et les nombres de musiques / playlists touchées et épargnées */
function plan(list, only = null) {
  const D = defs(); const out = []; let ns = 0, np = 0, ls = 0, lp = 0;
  for (const p of list) { const { v } = resolve(chain('p', p.id, D));
    let pu = null; if (!only) { if (D.plock[p.id]) { if (Object.keys(playlistPatch(v)).length) lp++; } else { const u = playlistPatch(v); for (const [k, x] of Object.entries(u)) if ((k === 'fade' ? (p.fade ?? 0) : p[k]) === x) delete u[k]; if (Object.keys(u).length) { pu = { _id: p.id, ...u }; np++; } } }
    const su = []; for (const s of p.sounds) { if (only && s.id !== only) continue; const u = soundPatch(v); if (!Object.keys(u).length) continue;
      if (D.lock[`${p.id}.${s.id}`] && !only) { ls++; continue; }
      for (const [k, x] of Object.entries(u)) if (k === 'volume' ? near(s.volume, x) : (s[k] ?? (k === 'fade' ? 0 : null)) === x) delete u[k];
      if (Object.keys(u).length) { su.push({ _id: s.id, ...u }); ns++; } }
    if (pu || su.length) out.push({ p, pu, su }); }
  return { out, ns, np, ls, lp };
}
async function run(P) {
  return hold(async () => {
    const pu = P.out.filter(x => x.pu).map(x => x.pu); if (pu.length) await foundry.documents.Playlist.implementation.updateDocuments(pu);
    for (const x of P.out) if (x.su.length) await x.p.updateEmbeddedDocuments('PlaylistSound', x.su);
  });
}
const plural = (n, a, b = a + 's') => `${n} ${n > 1 ? b : a}`;
async function applyUnder(kind, id, { confirm = true, quiet = false } = {}) {
  const P = plan(playlistsUnder(kind, id)); if (!P.ns && !P.np) { if (!quiet) ui.notifications.info('Tout le contenu suit déjà ces réglages.'); return 0; }
  if (confirm) { const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: 'Appliquer à tout le contenu', icon: 'fa-solid fa-wand-magic-sparkles' }, classes: ['sbm-dialog'],
    content: `<div class="sbm-panel"><p>${plural(P.ns, 'musique')} et ${plural(P.np, 'playlist')} vont être modifiées.</p>${P.ls || P.lp ? `<p class="sbm-note">${P.ls ? plural(P.ls, 'musique verrouillée', 'musiques verrouillées') : ''}${P.ls && P.lp ? ' et ' : ''}${P.lp ? plural(P.lp, 'playlist verrouillée', 'playlists verrouillées') : ''} ne ${P.ls + P.lp > 1 ? 'seront' : 'sera'} pas touchée${P.ls + P.lp > 1 ? 's' : ''}.</p>` : ''}<p class="sbm-note">Le canal (Musique, Ambiance, Interface) ne change pas.</p></div>` });
    if (!ok) return 0; }
  await run(P); if (!quiet || P.ns + P.np) ui.notifications.info(`Réglages appliqués : ${plural(P.ns, 'musique')}, ${plural(P.np, 'playlist')}.`); return P.ns + P.np;
}

/* ───────── déplacement : une playlist ou un dossier prend les réglages de son nouveau dossier ───────── */
Hooks.on('updatePlaylist', (p, ch, opt, uid) => { if (uid === game.user.id && ch && 'folder' in ch && defs().move && !opt?.sbmDefs) applyUnder('p', p.id, { confirm: false, quiet: true }); });
Hooks.on('updateFolder', (f, ch, opt, uid) => { if (f.type === 'Playlist' && uid === game.user.id && ch && 'folder' in ch && defs().move) applyUnder('f', f.id, { confirm: false, quiet: true }); });
Hooks.on('deleteFolder', (f, opt, uid) => { if (f.type === 'Playlist' && uid === game.user.id && hasOwn('f', f.id) && game.user.isGM) saveDefs(d => { delete d.f[f.id]; }); });
Hooks.on('deletePlaylist', (p, opt, uid) => { if (uid === game.user.id && game.user.isGM && (hasOwn('p', p.id) || isPLocked(p.id) || Object.keys(defs().lock).some(k => k.startsWith(p.id + '.')))) saveDefs(d => { delete d.p[p.id]; delete d.plock[p.id]; for (const k of Object.keys(d.lock)) if (k.startsWith(p.id + '.')) delete d.lock[k]; }); });

/* ───────── fenêtre ───────── */
function ctrl(k, val, dis) {
  const F = FIELDS[k]; const d = dis ? ' disabled' : '';
  if (F.kind === 'range') { const p = Math.round((val ?? F.d) * 100); return `<span class="sbm-dv-rng"><input type="range" min="0" max="100" step="1" name="v-${k}" value="${p}"${d}><output>${p} %</output></span>`; }
  if (F.kind === 'num') return `<span class="sbm-dv-num"><input type="number" min="0" max="60" step="0.1" name="v-${k}" value="${val ?? F.d}"${d}><small>s</small></span>`;
  return `<select name="v-${k}"${d}>${F.opts.map(([v, n]) => `<option value="${esc(String(v))}"${String(v) === String(val ?? F.d) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
}
function rowHTML(k, own, up, isG) {
  const set = own[k] !== undefined; const inh = up.v[k];
  const inhTxt = isG ? 'Celui de Foundry' : inh !== undefined ? `Hérité : ${fmtV(k, inh)}` : 'Hérité : Foundry';
  const from = !isG && inh !== undefined ? `<small class="sbm-dv-src">de « ${esc(up.src[k])} »</small>` : '';
  return `<div class="sbm-dv-row${set ? ' on' : ''}" data-k="${k}"><span class="sbm-dv-n">${FIELDS[k].n}</span>
    <select name="m-${k}" class="sbm-dv-mode"><option value="inh"${set ? '' : ' selected'}>${esc(inhTxt)}</option><option value="set"${set ? ' selected' : ''}>${isG ? 'Fixé' : 'Fixé ici'}</option></select>
    <span class="sbm-dv-c">${ctrl(k, set ? own[k] : inh, !set)}</span>${set ? '' : from}</div>`;
}
const readVal = (el, k) => { const i = el.querySelector(`[name="v-${k}"]`); const F = FIELDS[k]; if (F.kind === 'range') return Math.round(Number(i.value)) / 100; if (F.kind === 'num') return Math.max(0, Math.min(60, Math.round(Number(i.value) * 10) / 10 || 0)); const o = F.opts.find(x => String(x[0]) === i.value); return o ? o[0] : F.d; };

export async function openDefaults(kind, id, sid = null) {
  if (!game.user.isGM) return;
  const D = defs(); const isG = kind === 'g'; const isS = !!sid;
  const doc = kind === 'f' ? game.folders.get(id) : kind === 'p' ? game.playlists.get(id) : null; if (!isG && !doc) return;
  const s = isS ? doc.sounds.get(sid) : null; if (isS && !s) return;
  const title = isG ? 'Réglage global' : isS ? clean(s.name) : clean(doc.name);
  let body;
  if (isS) { const { v, src } = effFor('p', id); const lk = !!D.lock[`${id}.${sid}`];
    const cur = { vol: AH().volumeToInput(s.volume), rep: !!s.repeat, fade: (s.fade ?? 0) / 1000 };
    body = `<fieldset><legend>Cette musique</legend><table class="sbm-dv-tab"><tr><th></th><th>Réglage par défaut</th><th>Actuel</th></tr>${SK.map(k => `<tr><td>${FIELDS[k].n}</td><td>${v[k] !== undefined ? `${esc(fmtV(k, v[k]))} <small>de « ${esc(src[k])} »</small>` : '<small>Celui de Foundry</small>'}</td><td>${esc(fmtV(k, k === 'vol' ? Math.round(cur[k] * 100) / 100 : cur[k]))}</td></tr>`).join('')}</table>
      <label class="sbm-cb"><input type="checkbox" name="lock"${lk ? ' checked' : ''}> Verrouiller : « Appliquer à tout le contenu » et les déplacements ne la modifient jamais</label>
      <p class="sbm-note">Les réglages par défaut se fixent sur sa playlist, ses dossiers ou en global.</p></fieldset>`; }
  else { const own = isG ? D.g : (D[kind][id] || {}); const up = isG ? { v: {}, src: {} } : resolve(chain(kind, id, D).slice(0, -1));
    const n = playlistsUnder(kind, id); const nsnd = n.reduce((t, p) => t + p.sounds.size, 0);
    body = `<p class="sbm-note">${isG ? 'Valable partout, sauf là où un dossier, un sous-dossier ou une playlist fixe autre chose.' : 'Ce qui reste « Hérité » vient du niveau au-dessus.'} Concerne ${plural(n.length, 'playlist')} et ${plural(nsnd, 'musique')}.</p>
      <fieldset><legend>Musiques</legend>${SK.map(k => rowHTML(k, own, up, isG)).join('')}</fieldset>
      <fieldset><legend>Playlists</legend>${PK.map(k => rowHTML(k, own, up, isG)).join('')}</fieldset>
      ${kind === 'p' ? `<label class="sbm-cb"><input type="checkbox" name="plock"${D.plock[id] ? ' checked' : ''}> Verrouiller la playlist elle-même (mode, fondu, tri jamais écrasés)</label>` : ''}
      ${isG ? `<label class="sbm-cb"><input type="checkbox" name="move"${D.move ? ' checked' : ''}> Une playlist ou un dossier déplacé prend les réglages de son nouveau dossier</label>` : ''}
      <p class="sbm-note">Les nouvelles musiques et playlists prennent ces réglages tout de suite. Celles qui existent déjà changent seulement avec « Appliquer à tout le contenu ». Le canal (Musique, Ambiance, Interface) reste celui de Foundry.</p>`; }
  let el;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title: `Réglages par défaut · ${title}`, icon: 'fa-solid fa-sliders' }, classes: ['sbm-dialog', 'sbm-dv'], position: { width: isS ? 470 : 560 },
    content: `<div class="sbm-panel sbm-dvp">${body}</div>`, rejectClose: false,
    buttons: isS ? [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true }, { action: 'one', label: 'Appliquer à cette musique', icon: 'fa-solid fa-wand-magic-sparkles' }, { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }]
      : [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true }, { action: 'apply', label: 'Enregistrer et appliquer', icon: 'fa-solid fa-wand-magic-sparkles' }, { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (event, dlg) => { el = (dlg?.element ?? event?.target?.element ?? event?.target)?.querySelector?.('.sbm-dvp');
      el?.querySelectorAll('.sbm-dv-mode').forEach(m => m.addEventListener('change', () => { const r = m.closest('.sbm-dv-row'); const on = m.value === 'set'; r.classList.toggle('on', on); r.querySelectorAll('.sbm-dv-c input, .sbm-dv-c select').forEach(i => { i.disabled = !on; }); r.querySelector('.sbm-dv-src')?.classList.toggle('hid', on); }));
      el?.querySelectorAll('input[type="range"]').forEach(i => i.addEventListener('input', () => { const o = i.parentElement.querySelector('output'); if (o) o.textContent = `${i.value} %`; })); }
  });
  if (!res || res === 'cancel' || !el) return;
  if (isS) { const lk = el.querySelector('[name="lock"]').checked; await saveDefs(d => { if (lk) d.lock[`${id}.${sid}`] = 1; else delete d.lock[`${id}.${sid}`]; });
    if (res === 'one') { const P = plan([doc], sid); if (P.ns) { await run(P); ui.notifications.info(`« ${clean(s.name)} » suit maintenant ses réglages par défaut.`); } else ui.notifications.info('Cette musique suit déjà ses réglages par défaut.'); }
    return; }
  const o = {}; for (const k of [...SK, ...PK]) if (el.querySelector(`[name="m-${k}"]`)?.value === 'set') o[k] = readVal(el, k);
  await saveDefs(d => { if (isG) { d.g = o; d.move = !!el.querySelector('[name="move"]')?.checked; } else d[kind][id] = o;
    if (kind === 'p') { if (el.querySelector('[name="plock"]')?.checked) d.plock[id] = 1; else delete d.plock[id]; } });
  if (res === 'apply') await applyUnder(kind, id);
}

export const DEFAULTS_API = { defs, effFor, openDefaults, applyUnder, hasOwn, isLocked };
