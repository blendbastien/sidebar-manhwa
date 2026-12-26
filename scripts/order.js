/* Sidebar Manhwa 1.35.5 — L'ORDRE MANUEL DES DOSSIERS TIENT (Acteurs, Objets, Journal, Scènes, Tables, Cartes, Macros, Playlists).
 * Constat (test2, 11/12/2026) : dans un dossier en tri manuel, Foundry range les entrées par leur champ « sort ». Une entrée créée,
 * importée ou jamais déplacée a sort = 0 ; un dossier passé de « A → Z » à « manuel » garde ces 0. Entre deux entrées de même rang,
 * Foundry n'a AUCUN ordre enregistré : il prend l'ordre dans lequel le serveur les lui donne, qui n'est pas celui de la séance
 * (une entrée créée s'affiche en dernier, puis change de place au rechargement). Glisser une entrée n'en range qu'une : les autres
 * restent à égalité. 889 entrées de 160 dossiers étaient dans ce cas.
 * Ici : chaque entrée d'un dossier manuel reçoit un rang à elle.
 *  - dossier jamais rangé (toutes à égalité) : par nom, ce que « A → Z » montrait avant le passage en manuel ;
 *  - dossier rangé en partie : les entrées rangées ne sont PAS réécrites ; seules celles à égalité le sont, dans l'ordre de leur
 *    création, glissées dans l'intervalle libre jusqu'au rang suivant (le moins d'écritures possible).
 * Quand : une fois au chargement (MJ actif seulement), puis seulement quand une égalité peut apparaître — entrée créée, entrée changée
 * de dossier, dossier passé en manuel. Les changements proches sont regroupés (400 ms). Un changement de rang ne relance RIEN
 * (les crochets ne regardent que « folder » et « sorting ») : pas de boucle, aucun travail pendant le jeu.
 * Les dossiers en « A → Z » ne sont pas touchés.
 * Filet : avant une opération en nombre (plus de 20 rangs), les anciens rangs sont gardés dans le réglage monde « orderUndo »
 * (la copie de sécurité de la Fiche ne garde que des réglages, pas les rangs) ; api.undoOrder() les remet.
 * Charge (mesurée sur test2, 12/12/2026) : Foundry redessine la liste des scènes ET la barre de navigation à CHAQUE scène modifiée.
 * 330 rangs de scènes écrits d'un coup = 331 rendus de la liste, page figée 60 secondes. Pendant une écriture en nombre de scènes,
 * ces rendus sont donc RETENUS chez tout le monde (message « orderHold » sur le canal du module) et faits une seule fois à la fin.
 * Fichier autonome. */
const ID = 'sidebar-manhwa';
const STEP = 100000;   /* CONST.SORT_INTEGER_DENSITY */
const types = () => (CONST.FOLDER_DOCUMENT_TYPES || []).filter(t => !['Compendium', 'Adventure'].includes(t) && game.collections.get(t));
const boss = () => !!game.user?.isGM && (game.users.activeGM ? game.users.activeGM.isSelf : true);
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'fr', { numeric: true, sensitivity: 'base' }) || (a.id < b.id ? -1 : 1);
const born = d => Number(d._stats?.createdTime) || 0;
const renumber = order => order.map((d, i) => ({ _id: d.id, sort: (i + 1) * STEP })).filter((u, i) => order[i].sort !== u.sort);

/** nouveaux rangs d'un groupe (les entrées d'un même dossier, ou ses sous-dossiers) ; [] si chacune a déjà le sien */
function plan(docs) {
  if (docs.length < 2) return [];
  const count = new Set(); for (const d of docs) count.add(d.sort);
  if (count.size === docs.length) return [];
  if (count.size === 1) return renumber([...docs].sort(byName));
  const order = [...docs].sort((a, b) => (a.sort - b.sort) || (born(a) - born(b)) || byName(a, b)); const out = [];
  for (let i = 0; i < order.length;) {
    let j = i; while (j + 1 < order.length && order[j + 1].sort === order[i].sort) j++;
    const k = j - i + 1;
    if (k > 1) { const v = order[i].sort; const gap = j + 1 < order.length ? Math.floor((order[j + 1].sort - v) / k) : STEP;
      if (gap < 1) return renumber(order);   /* plus de place entre deux rangs : on renumérote le dossier */
      for (let n = 1; n < k; n++) out.push({ _id: order[i + n].id, sort: v + n * gap }); }
    i = j + 1;
  }
  return out;
}
/* groupes en tri manuel d'un type : entrées par dossier, sous-dossiers par dossier parent ; « root » = hors dossier (tri de l'onglet) */
function groups(type, only) {
  const col = game.collections.get(type); const rootManual = col?.sortingMode === 'm';
  const manual = k => k === 'root' ? rootManual : game.folders.get(k)?.sorting === 'm';
  const docs = new Map(), fols = new Map();
  const push = (m, k, d) => { if ((only && !only.has(k)) || !manual(k)) return; (m.get(k) || m.set(k, []).get(k)).push(d); };
  for (const d of col) push(docs, d.folder?.id || 'root', d);
  for (const f of game.folders) if (f.type === type) push(fols, f.folder?.id || 'root', f);
  return [docs, fols];
}
let BUSY = false;
/* ── rendus retenus pendant une écriture en nombre de scènes ── */
const SOCKET = `module.${ID}`; const HELD = new Map(); let HT = null;
function hold(on) {
  clearTimeout(HT);
  if (on) {
    for (const app of [ui.scenes, ui.scenes?.popout, ui.nav]) { if (!app || HELD.has(app) || Object.hasOwn(app, 'render')) continue; HELD.set(app, false);
      app.render = function (...a) { if (a[0] === true || a[0]?.force) return Object.getPrototypeOf(app).render.apply(app, a); HELD.set(app, true); return Promise.resolve(app); }; }
    HT = setTimeout(() => hold(false), 90000);   /* garde-fou : rien n'est jamais retenu pour de bon */
    return;
  }
  for (const [app, asked] of HELD) { delete app.render; if (asked && app.rendered) { try { app.render(); } catch (e) { console.error(`${ID} | ordre manuel`, e); } } }
  HELD.clear();
}
const heavy = todo => todo.some(x => x.t === 'Scene' && x.du.length > 8);
async function write(todo) {
  const big = heavy(todo); if (big) { hold(true); game.socket?.emit(SOCKET, { t: 'orderHold', on: true }); }
  try { for (const { t, du, fu } of todo) { if (du.length) await getDocumentClass(t).updateDocuments(du); if (fu?.length) await getDocumentClass('Folder').updateDocuments(fu); } }
  finally { if (big) { hold(false); game.socket?.emit(SOCKET, { t: 'orderHold', on: false }); } }
}
/** donne un rang à chaque entrée à égalité. dry = ne rien écrire, rendre seulement le compte. only = Set de dossiers (ou « root »). */
export async function fixOrder({ only = null, dry = false, quiet = false, kinds = types() } = {}) {
  if (!boss() || (BUSY && !dry)) return null; const todo = []; let n = 0, g = 0;
  for (const t of kinds) { const [docs, fols] = groups(t, only); const du = [], fu = [];
    for (const list of docs.values()) { const p = plan(list); if (p.length) { du.push(...p); g++; } }
    for (const list of fols.values()) { const p = plan(list); if (p.length) { fu.push(...p); g++; } }
    if (du.length || fu.length) { todo.push({ t, du, fu }); n += du.length + fu.length; } }
  if (dry || !n) return { n, g, todo: dry ? todo : undefined };
  BUSY = true;
  try {
    if (n > 20) { const before = {}; const keep = (k, col, ups) => { if (!ups.length) return; const o = before[k] ||= {}; for (const u of ups) { const d = col.get(u._id); if (d) o[u._id] = d.sort; } };
      for (const { t, du, fu } of todo) { keep(t, game.collections.get(t), du); keep('Folder', game.folders, fu); }
      try { await game.settings.set(ID, 'orderUndo', { at: Date.now(), n, g, before }); } catch (e) { console.warn(`${ID} | ordre manuel : anciens rangs non gardés`, e); } }
    await write(todo);
  } finally { BUSY = false; }
  if (!quiet) ui.notifications.info(`Ordre manuel des dossiers : ${n} entrée${n > 1 ? 's' : ''} sans rang enregistré dans ${g} dossier${g > 1 ? 's' : ''}. C'est fait : l'ordre ne changera plus tout seul.`);
  return { n, g };
}
/** remet les rangs d'avant la dernière opération en nombre (réglage « orderUndo ») */
export async function undoOrder() {
  if (!game.user?.isGM) return null; let u = {}; try { u = game.settings.get(ID, 'orderUndo') || {}; } catch (e) { u = {}; }
  if (!u.before) return { n: 0 }; const todo = [];
  for (const [k, map] of Object.entries(u.before)) { const col = k === 'Folder' ? game.folders : game.collections.get(k); if (!col) continue;
    const ups = Object.entries(map).filter(([id, v]) => col.get(id) && col.get(id).sort !== v).map(([id, v]) => ({ _id: id, sort: v })); if (ups.length) todo.push({ t: k, du: ups }); }
  const n = todo.reduce((t, x) => t + x.du.length, 0); if (!n) return { n: 0 };
  BUSY = true; try { await write(todo); } finally { BUSY = false; }
  return { n };
}
/* en cours de séance : on regroupe les changements proches (import de 50 entrées = un seul passage) */
let Q = new Map(), T = null;
function later(type, key) { if (!boss() || !type || BUSY) return; (Q.get(type) || Q.set(type, new Set()).get(type)).add(key); clearTimeout(T); T = setTimeout(flush, 400); }
async function flush() { const q = Q; Q = new Map(); for (const [t, keys] of q) { try { await fixOrder({ kinds: [t], only: keys, quiet: true }); } catch (e) { console.error(`${ID} | ordre manuel`, e); } } }
const keyOf = d => d.folder?.id || 'root';

Hooks.once('init', () => { game.settings.register(ID, 'orderUndo', { scope: 'world', config: false, type: Object, default: {} }); });
Hooks.once('ready', () => {
  game.socket?.on(SOCKET, m => { if (m?.t === 'orderHold' && !game.users.activeGM?.isSelf) hold(!!m.on); });
  for (const t of types()) {
    Hooks.on(`create${t}`, d => later(t, keyOf(d)));
    Hooks.on(`update${t}`, (d, ch) => { if ('folder' in (ch ?? {})) later(t, keyOf(d)); });
  }
  Hooks.on('createFolder', f => later(f.type, keyOf(f)));
  Hooks.on('updateFolder', (f, ch) => { if ('sorting' in (ch ?? {}) && f.sorting === 'm') later(f.type, f.id); if ('folder' in (ch ?? {})) later(f.type, keyOf(f)); });
  const m = game.modules.get(ID); if (m) Object.assign(m.api ||= {}, { fixOrder, undoOrder });
  if (globalThis.SidebarManhwa) Object.assign(globalThis.SidebarManhwa, { fixOrder, undoOrder });
  setTimeout(() => { fixOrder().catch(e => console.error(`${ID} | ordre manuel`, e)); }, 3000);
});
