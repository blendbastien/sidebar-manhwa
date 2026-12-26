/* Sidebar Manhwa 1.35.3 — LES LISTES GARDENT LEUR PLACE (Objets, Acteurs, Journal).
 * Foundry redessine tout l'onglet quand une entrée change (nom, image, dossier…), puis l'habillage du module change les hauteurs :
 * la liste sautait de plusieurs centaines de pixels. Ici on retient un REPÈRE (la première entrée visible et sa distance au haut de la liste)
 * juste avant le changement, et on le remet au même endroit après le rendu et après l'habillage.
 * Fichier autonome (aucun import). */
const TABS = { Item: "items", Actor: "actors", JournalEntry: "journal" };
const ST = new WeakMap();   /* racine de l'onglet → { key, off, until, user } */
const listOf = root => root?.querySelector?.(":scope > .directory-list") || root?.querySelector?.(".directory-list") || null;
const keyOf = li => li.dataset.entryId ? `e:${li.dataset.entryId}` : li.dataset.folderId ? `f:${li.dataset.folderId}` : li.dataset.uuid ? `u:${li.dataset.uuid}` : "";
const find = (list, key) => { const [k, id] = [key.slice(0, 1), key.slice(2)]; const esc = CSS.escape(id);
  return list.querySelector(k === "e" ? `[data-entry-id="${esc}"]` : k === "f" ? `[data-folder-id="${esc}"]` : `[data-uuid="${esc}"]`); };

function apps(docName) { const out = []; const tab = TABS[docName]; const main = tab && ui[tab]; if (main?.rendered && main.element) out.push(main);
  for (const a of foundry.applications.instances?.values?.() ?? []) if (a !== main && a.rendered && a.constructor === main?.constructor) out.push(a); return out; }

/** note le repère d'une liste : première ENTRÉE visible et sa distance au haut de la liste.
 *  Les en-têtes de dossier restent collés en haut pendant le défilement : ils ne servent de repère que s'il n'y a aucune entrée visible. */
function capture(root) {
  const list = listOf(root); if (!list || !list.clientHeight) return; const top = list.getBoundingClientRect().top; let best = null;
  for (const li of list.querySelectorAll("li.directory-item[data-entry-id]")) { if (!li.offsetParent) continue; const r = li.getBoundingClientRect(); if (r.bottom <= top + 1) continue; best = { key: keyOf(li), off: r.top - top }; break; }
  if (!best) for (const li of list.querySelectorAll("li.folder")) { if (!li.offsetParent) continue; const key = keyOf(li); const head = li.querySelector(":scope > header") || li; if (!key || getComputedStyle(head).position === "sticky") continue;
    const r = head.getBoundingClientRect(); if (r.bottom <= top + 1) continue; best = { key, off: r.top - top }; break; }
  const st = ST.get(root) || {}; if (best) { st.key = best.key; st.off = best.off; } else { st.key = ""; st.off = 0; } st.top = list.scrollTop; ST.set(root, st);
}
/** remet le repère à sa place (rien si l'utilisateur a repris la main) */
function restore(root) {
  const st = ST.get(root); const list = listOf(root); if (!st || !list || st.user) return;
  if (!st.key) { if (st.top != null && Math.abs(list.scrollTop - st.top) > 1) list.scrollTop = st.top; return; }
  const li = find(list, st.key); if (!li || !li.offsetParent) { if (st.top != null) list.scrollTop = st.top; return; }
  const head = li.matches("li.folder") ? (li.querySelector(":scope > header") || li) : li; const d = head.getBoundingClientRect().top - list.getBoundingClientRect().top - st.off;
  if (Math.abs(d) > 1) list.scrollTop += d;
}
function watch(root) {
  if (root.dataset.sbKeep) return; root.dataset.sbKeep = "1";
  const mine = () => { const st = ST.get(root); if (st && st.until && Date.now() < st.until) st.user = true; };
  for (const ev of ["wheel", "touchstart", "pointerdown", "keydown"]) root.addEventListener(ev, mine, { capture: true, passive: true });
}
/** un document de cette famille va changer : on note le repère des listes ouvertes, puis on le tient pendant le rendu et l'habillage */
function hold(docName) { for (const app of apps(docName)) { const root = app.element; if (!(root instanceof HTMLElement)) continue; watch(root);
  const st0 = ST.get(root); if (!(st0?.until && Date.now() < st0.until)) capture(root);   /* déjà en cours (plusieurs changements d'affilée) : on garde le premier repère */
  const st = ST.get(root); if (!st) continue; st.until = Date.now() + 900; st.user = false; } }
function settle(root) {
  const st = ST.get(root); if (!st || !st.until) return; watch(root);
  restore(root); requestAnimationFrame(() => { restore(root); requestAnimationFrame(() => restore(root)); });
  for (const ms of [60, 180, 400, 800]) setTimeout(() => { if (ST.get(root) === st && Date.now() < st.until + 50) restore(root); }, ms);
}

for (const [doc, tab] of Object.entries(TABS)) {
  for (const h of [`update${doc}`, `create${doc}`, `delete${doc}`]) Hooks.on(h, () => { try { hold(doc); } catch (e) { console.debug("sidebar-manhwa", e); } });
  const cls = { items: "ItemDirectory", actors: "ActorDirectory", journal: "JournalDirectory" }[tab];
  Hooks.on(`render${cls}`, (app, html) => { try { const root = html instanceof HTMLElement ? html : (html?.[0] ?? app.element); if (root) { watch(root); settle(root); } } catch (e) { console.debug("sidebar-manhwa", e); } });
}
for (const h of ["updateFolder", "createFolder", "deleteFolder"]) Hooks.on(h, f => { try { if (TABS[f?.type]) hold(f.type); } catch (e) { console.debug("sidebar-manhwa", e); } });
