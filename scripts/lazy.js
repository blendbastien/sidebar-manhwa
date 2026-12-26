/* Sidebar Manhwa — images de la barre latérale (fonds des cartes de dossiers, vignettes des scènes, objets, acteurs, journal)
 * 1. réduites une fois pour toutes (1.16.1) : l'image d'origine (souvent plusieurs Mo) est ramenée à une vignette
 *    (720 px pour les fonds de cartes, 256 px pour les vignettes des entrées), gardée en mémoire (URL blob)
 *    et dans le cache du navigateur (Cache Storage) → plus de relecture ni de décodage de l'image géante ;
 * 2. calculées pour les éléments visibles ou proches de l’écran, par lots de quatre. */
const CACHE = "sidebar-manhwa-vignettes-v1", BG_W = 720, IMG_W = 256;
const READY = new Map();   /* clé (url|largeur) → url à afficher (blob de la vignette, ou l'originale si on ne peut pas réduire) */
const PENDING = new Map(); /* clé → demande en attente */
const K = (u, w) => `${w}|${u}`;
const cssUrl = u => `url("${String(u).replace(/["\\]/g, "\\$&")}")`;
const keyOf = (u, w) => { try { const x = new URL(u, location.href); x.searchParams.set("sbm-vignette", String(w)); return x.href; } catch (e) { return null; } };

async function makeThumb(url, W) {
  const key = keyOf(url, W); let cache = null;
  try { cache = await caches.open(CACHE); const hit = key && await cache.match(key); if (hit) return hit.headers.get("x-sbm-small") ? url : URL.createObjectURL(await hit.blob()); } catch (e) { cache = null; }
  const small = async () => { if (cache && key) { try { await cache.put(key, new Response("", { headers: { "x-sbm-small": "1" } })); } catch (e) { console.debug("sidebar-manhwa", e); } } return url; };   /* retenu : pas besoin de la retélécharger la prochaine fois */
  const img = new Image(); img.crossOrigin = "anonymous"; img.decoding = "async"; img.src = url;
  try { await img.decode(); } catch (e) { return url; }   /* pas de CORS ou image cassée : on garde l'originale */
  const nw = img.naturalWidth, nh = img.naturalHeight; if (!nw || !nh) return url;
  const s = W / Math.max(nw, W === IMG_W ? nh : 0); if (s >= 0.83) return small();   /* déjà petite */
  const w = Math.max(1, Math.round(nw * s)), h = Math.max(1, Math.round(nh * s));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.imageSmoothingQuality = "high";
  try { g.drawImage(img, 0, 0, w, h); } catch (e) { return url; }
  const blob = await new Promise(res => { try { cv.toBlob(res, "image/webp", W === IMG_W ? 0.86 : 0.82); } catch (e) { res(null); } });
  if (!blob) return url;
  if (cache && key) { try { await cache.put(key, new Response(blob, { headers: { "content-type": "image/webp" } })); } catch (e) { console.debug("sidebar-manhwa", e); } }
  return URL.createObjectURL(blob);
}
/* Une demande par source et taille. Les éléments qui la partagent reçoivent
 * directement le résultat, y compris si un autre onglet les a créés entre-temps. */
const IMG_SEL = 'img.thumbnail, img.sbj-thumb, img.journal-thumbnail';
const TARGETS = '[data-lzu], ' + IMG_SEL;
const Q = new Set();
let running = 0;
const srcOf = img => img.dataset.sbmo || img.getAttribute('src') || '';
function assign(el, url, v, t) {
  if (v) {
    if (el.dataset.lzu !== url || el.dataset.lzv !== v) return;
    delete el.dataset.lzv;
    delete el.dataset.lzu;
    el.style.setProperty(v, cssUrl(t));
  } else if (t !== url && srcOf(el) === url) {
    el.dataset.sbmo = url;
    el.decoding = 'async';
    if (el.getAttribute('src') !== t) el.src = t;
  }
}
function pump() {
  while (running < 4 && Q.size) {
    const job = Q.values().next().value;
    Q.delete(job);
    const { k, url, width, elements } = job;
    if (PENDING.get(k) !== job) continue;
    if (![...elements.keys()].some(el => el.isConnected)) {
      PENDING.delete(k);
      continue;
    }
    running++;
    makeThumb(url, width).catch(() => url).then(t => {
      if (PENDING.get(k) !== job) {
        if (t !== url) URL.revokeObjectURL(t);
        return;
      }
      PENDING.delete(k);
      READY.set(k, t);
      for (const [el, v] of elements) if (el.isConnected) assign(el, url, v, t);
    }).finally(() => { running--; pump(); });
  }
}
function show(el) {
  const v = el.dataset.lzv;
  const url = v ? el.dataset.lzu : srcOf(el);
  if (!url || (!v && el.dataset.sbmo)) return;
  const width = v ? BG_W : IMG_W;
  const k = K(url, width);
  if (READY.has(k)) return assign(el, url, v, READY.get(k));
  if (!PENDING.has(k)) {
    const job = { k, url, width, elements: new Map() };
    PENDING.set(k, job);
    Q.add(job);
  }
  PENDING.get(k).elements.set(el, v);
  pump();
}
let observer;
const watched = new WeakSet();
function unwatch(el) {
  if (!watched.delete(el)) return;
  observer.unobserve(el);
}
function watch(el) {
  if (!globalThis.IntersectionObserver) return show(el);
  if (watched.has(el)) return;
  observer ??= new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting && watched.has(e.target)) {
      unwatch(e.target);
      if (e.target.isConnected) show(e.target);
    }
  }, { rootMargin: '250px 0px' });
  watched.add(el);
  observer.observe(el);
}
function prepare(el) {
  if (el.dataset.lzu) {
    if (READY.has(K(el.dataset.lzu, BG_W))) { unwatch(el); show(el); }
    else watch(el);
    return;
  }
  const u = srcOf(el);
  if (!u || el.dataset.sbmo || /^(data|blob):/.test(u)) return;
  if (READY.has(K(u, IMG_W))) { unwatch(el); show(el); return; }
  el.loading = 'lazy';
  el.decoding = 'async';
  if (!/\/base64data\/|\/thumbs?\//i.test(u)) watch(el);
}
export const lzAttr = (varName, url) => url ? ` data-lzv="${varName}" data-lzu="${String(url).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"` : "";
export function lzSet(el, varName, url) {
  if (!el) return;
  if (!url) {
    unwatch(el);
    el.style.removeProperty(varName);
    delete el.dataset.lzv;
    delete el.dataset.lzu;
    return;
  }
  if (el.dataset.lzu === url && el.dataset.lzv === varName && watched.has(el)) return;
  el.dataset.lzv = varName;
  el.dataset.lzu = url;
  prepare(el);
}
function scan(root, selector, fn) {
  if (!root?.querySelectorAll) return;
  if (root.matches?.(selector)) fn(root);
  for (const el of root.querySelectorAll(selector)) fn(el);
}
export function lazyScan(root) { scan(root, '[data-lzu]', prepare); }
export function prewarm(root) { scan(root, TARGETS, prepare); }

/** oublie la vignette d'UNE image (1.19.1) : quand une image est remplacée sous le même chemin (ré-upload), la vignette en cache serait l'ancienne */
const BUSTED = new Map();
/** l'url à afficher pour une image : avec un cache-buster si elle a été remplacée pendant la session */
export const bust = url => { const t = BUSTED.get(url); return t ? url + (url.includes("?") ? "&" : "?") + "sbm=" + t : url; };
export async function forgetThumb(url) { if (!url) return; BUSTED.set(url, Date.now()); for (const W of [BG_W, IMG_W]) { const k = K(url, W); const t = READY.get(k); READY.delete(k); PENDING.delete(k); if (t && t !== url) { try { URL.revokeObjectURL(t); } catch (e) { console.debug("sidebar-manhwa", e); } } }
  try { const cache = await caches.open(CACHE); for (const W of [BG_W, IMG_W]) { const key = keyOf(url, W); if (key) await cache.delete(key); } } catch (e) { console.debug("sidebar-manhwa", e); }
  /* images déjà affichées avec cette source : on remet l'originale (avec un cache-buster) pour qu'elles se rafraîchissent */
  const b = bust(url);
  for (const img of document.querySelectorAll(IMG_SEL)) if (srcOf(img) === url) { delete img.dataset.sbmo; img.src = b; } }
/** vide les vignettes (après changement d'une image, par exemple) */
export async function clearThumbs() { Q.clear(); PENDING.clear(); READY.clear(); try { await caches.delete(CACHE); } catch (e) { console.debug("sidebar-manhwa", e); } }
Hooks.once('ready', () => {
  const sb = document.getElementById('sidebar') || document.body;
  prewarm(sb);
  // Les playlists gèrent leurs fonds avec lzSet. Les vues filtrées utilisent lazyScan.
  new MutationObserver(records => {
    const added = new Set(), removed = new Set();
    const pl = ui.playlists?.element;
    for (const m of records) {
      for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected && !(pl instanceof HTMLElement && pl.contains(n))) added.add(n);
      for (const n of m.removedNodes) if (n.nodeType === 1 && !n.isConnected) removed.add(n);
    }
    for (const n of removed) scan(n, TARGETS, unwatch);
    for (const n of added) {
      let parent = n.parentElement;
      while (parent && parent !== sb && !added.has(parent)) parent = parent.parentElement;
      if (!added.has(parent)) prewarm(n);
    }
  }).observe(sb, { childList: true, subtree: true });
});
